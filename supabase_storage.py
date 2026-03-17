import requests
from flask import current_app

def _hdrs(service=False):
    k = current_app.config['SUPABASE_SERVICE'] if service else current_app.config['SUPABASE_KEY']
    return {'apikey': k, 'Authorization': f'Bearer {k}'}

def upload_file(data: bytes, path: str, ctype: str) -> str:
    url    = current_app.config['SUPABASE_URL']
    bucket = current_app.config['SUPABASE_BUCKET']
    h = _hdrs(service=True)
    h['Content-Type'] = ctype
    h['x-upsert'] = 'true'
    r = requests.post(f'{url}/storage/v1/object/{bucket}/{path}', headers=h, data=data, timeout=300)
    if r.status_code not in (200, 201):
        raise Exception(f'Upload failed: {r.status_code} {r.text}')
    return public_url(path)

def public_url(path: str) -> str:
    u = current_app.config['SUPABASE_URL']
    b = current_app.config['SUPABASE_BUCKET']
    return f'{u}/storage/v1/object/public/{b}/{path}'

def signed_url(path: str, expires=3600) -> str:
    u = current_app.config['SUPABASE_URL']
    b = current_app.config['SUPABASE_BUCKET']
    k = current_app.config['SUPABASE_SERVICE']
    h = {'apikey': k, 'Authorization': f'Bearer {k}', 'Content-Type': 'application/json'}
    r = requests.post(f'{u}/storage/v1/object/sign/{b}/{path}', headers=h,
                      json={'expiresIn': expires}, timeout=15)
    if r.status_code == 200:
        return f"{u}/storage/v1{r.json()['signedURL']}"
    raise Exception(f'Signed URL failed: {r.text}')

def delete_file(path: str):
    u = current_app.config['SUPABASE_URL']
    b = current_app.config['SUPABASE_BUCKET']
    requests.delete(f'{u}/storage/v1/object/{b}/{path}', headers=_hdrs(True), timeout=15)
