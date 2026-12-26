"""可选私有仓库适配器。默认不实例化，课堂演示使用本机模拟仓库。"""
import base64
import json
import re
from http.client import HTTPSConnection
from urllib.parse import quote


class PrivateBackup:
    def __init__(self,repo,token):
        if not re.fullmatch(r'[A-Za-z0-9-]+/[A-Za-z0-9_.-]+',repo) or not token:
            raise ValueError("私有测试仓库参数或授权缺失")
        if repo.lower() in ('dsdh-python/isad','dsdh-ar/isad') or repo.split('/')[-1] in ('.','..'):
            raise ValueError("不能使用课程仓库")
        self.repo=repo
        self.token=token

    def call(self,method,path,payload=None,allow_missing=False):
        client=HTTPSConnection('api.github.com',timeout=8)
        try:
            client.request(method,'/repos/'+self.repo+path,
                           body=json.dumps(payload).encode() if payload else None,
                           headers={'Authorization':'Bearer '+self.token,
                                    'User-Agent':'ClassFlow-Local','Accept':'application/vnd.github+json',
                                    'Content-Type':'application/json'})
            r=client.getresponse()
            out=r.read()
            if allow_missing and r.status==404:
                return None
            if r.status not in (200,201):
                raise ValueError('仓库请求失败，请检查授权与文件版本')
            return json.loads(out)
        finally:
            client.close()

    def upload(self,roster):
        meta=self.call('GET','')
        if meta.get('private') is not True or meta.get('full_name','').lower()!=self.repo.lower():
            raise ValueError('目标必须为指定的私有仓库')
        branch=meta['default_branch']
        path='/contents/'+quote('选课名单.json')
        old=self.call('GET',path+'?ref='+quote(branch,safe=''),allow_missing=True)
        raw=json.dumps(roster,ensure_ascii=False,indent=2).encode()
        payload={'message':'chore: 保存虚构演示名单','branch':branch,
                 'content':base64.b64encode(raw).decode()}
        if old is not None:
            payload['sha']=old['sha']
        return self.call('PUT',path,payload)['commit']['sha']
