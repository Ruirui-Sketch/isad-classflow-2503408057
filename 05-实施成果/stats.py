"""A4. 计算只接收当前查询的记录，CSV 只读取不可覆盖的汇总快照。"""
import csv
import io
import json
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP

HEAD = '题号,汇总时间,单位,有效总数,选项,计数,占比,正确率,判分状态'.split(',')


def percent(n, total):
    if n is None or not total:
        return '暂不可计算'
    number = (Decimal(n * 100) / total).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    return format(number, 'f').rstrip('0').rstrip('.') + '%'


def stamp(ms):
    return datetime.fromtimestamp(ms/1000, timezone(timedelta(hours=8))).isoformat(timespec='milliseconds')


def build_stats(q, rows, complete=True):
    options = json.loads(q['options'])
    records, valid = {}, []
    reasons = dict(重传=0, 无效选项=0, 超时=0, 改答=0)
    for row in rows:
        if (row['room'], row['question_id']) != (q['room'], q['id']):
            continue
        key = row['id']
        if key in records:
            if records[key] != row:
                raise ValueError('相同答卷 ID 的内容冲突，请先核对')
            reasons['重传'] += 1
            continue
        records[key] = row
        if type(row['choice']) is not int or not 0 <= row['choice'] < len(options):
            reasons['无效选项'] += 1
        elif not q['created_ms'] <= row['created_ms'] <= q['deadline_ms']:
            reasons['超时'] += 1
        else:
            valid.append(row)
    # 一人多次有效选择按服务接收时间排序。昵称不参与合并。
    people = bool(valid) and all(r.get('participant_key') for r in valid)
    if people:
        latest = {}
        for row in sorted(valid, key=lambda x: (x['created_ms'], x['id'])):
            latest[row['participant_key']] = row
        reasons['改答'] = len(valid) - len(latest)
        valid = list(latest.values())
    counts = [0] * len(options)
    for r in valid:
        counts[r['choice']] += 1
    total = sum(counts)
    key = q['answer_index']
    if not complete:
        status = '可能不完整'
    elif not records:
        status = '暂无作答'
    elif not total:
        status = '无有效作答'
    elif type(key) is not int or not 0 <= key < len(options):
        status = '缺少判分依据'
    else:
        status = '已判分'
    rights = counts[key] if status == '已判分' else None
    parts = [dict(label='ABCD'[i], text=label, count=counts[i], ratio=percent(counts[i], total),
                  isCorrect=(i == key if rights is not None else None))
             for i, label in enumerate(options)]
    return dict(total=total, unit='人' if people else '份', counts=counts, options=parts,
                excluded=sum(reasons.values()), reasons=reasons, correctCount=rights,
                correctRate=percent(rights, total), status=status, exportable=complete and total > 0)


class FieldError(ValueError):
    """仅报告字段问题，不将整行内容带回页面。"""


def check_export_fields(headers, snapshot):
    actual=list(headers)
    if actual != HEAD:
        missing=[k for k in HEAD if k not in actual]
        extra=[k for k in actual if k not in HEAD]
        if missing:
            raise FieldError('缺少列：'+'、'.join(missing))
        if extra:
            safe={'姓名','学号','昵称','备注','专业'}
            raise FieldError('多余列：'+'、'.join(k if k in safe else '第 '+str(actual.index(k)+1)+' 列' for k in extra))
        raise FieldError('列顺序或重复列异常，请核对九列表头')
    for key,label in [('question_id','题号'),('as_of_ms','汇总时间'),('unit','单位'),
                      ('total','有效总数'),('counts','计数'),('correct_count','正确率')]:
        if key not in snapshot.keys():
            raise FieldError('缺少字段：'+label)
    try:
        counts=json.loads(snapshot['counts'])
    except (ValueError,TypeError):
        raise FieldError('计数：列表格式错误')
    total,right=snapshot['total'],snapshot['correct_count']
    if snapshot['unit'] not in ('人','份'):
        raise FieldError('单位：请使用人或份')
    if type(snapshot['question_id']) is not int or snapshot['question_id']<=0:
        raise FieldError('题号：必须为正整数')
    if type(snapshot['as_of_ms']) is not int:
        raise FieldError('汇总时间：需要毫秒时间戳')
    if type(counts) is not list or not 2<=len(counts)<=4:
        raise FieldError('选项：数量应为 2 至 4 个')
    if any(type(n) is not int or n<0 for n in counts):
        raise FieldError('计数：必须为非负整数')
    if type(total) is not int or total<=0 or sum(counts)!=total:
        raise FieldError('有效总数：须大于零且等于各选项计数之和')
    if right is not None and (type(right) is not int or right not in counts):
        raise FieldError('正确率：答对数与选项计数不符')
    return counts


def csv_bytes(snapshot, headers=HEAD):
    counts=check_export_fields(headers,snapshot)
    total,right=snapshot['total'],snapshot['correct_count']
    output = io.StringIO(newline='')
    writer = csv.writer(output)
    writer.writerow(HEAD)
    # 构造固定九列，拒绝直接拼接昵称、题干或自由文本。
    for i, n in enumerate(counts):
        writer.writerow([f"Q{snapshot['question_id']:02d}", stamp(snapshot['as_of_ms']),
                         snapshot['unit'], total, 'ABCD'[i], n, percent(n,total),
                         percent(right,total), '缺少判分依据' if right is None else '已判分'])
    return output.getvalue().encode('utf-8-sig')
