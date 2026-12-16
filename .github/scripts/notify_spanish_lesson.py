#!/usr/bin/env python3
"""Lembrete da aula autônoma a partir do início combinado."""
import datetime
from zoneinfo import ZoneInfo
import requests
from notify_reminders import APP_URL, get_auth, collect_tokens, patch_field

UID = 'SuhH3V0m5yXJFyf7JBzA28yuay32'

def main():
    now = datetime.datetime.now(ZoneInfo('America/Sao_Paulo'))
    if now.date() < datetime.date(2027, 1, 6):
        print('As aulas ainda não começaram.'); return
    if now.weekday() not in (0, 2):
        print('Não é dia de aula.'); return
    token, pid = get_auth()
    base = f'https://firestore.googleapis.com/v1/projects/{pid}/databases/(default)/documents'
    path = f'students/{UID}'
    response = requests.get(f'{base}/{path}', headers={'Authorization': f'Bearer {token}'}, timeout=30)
    response.raise_for_status()
    fields = response.json().get('fields', {})
    today = now.date().isoformat()
    if fields.get('lembreteEspanholData', {}).get('stringValue') == today:
        print('Lembrete já enviado hoje.'); return
    tokens = collect_tokens(fields)
    if not tokens:
        print('Nenhum aparelho com notificações ativadas.'); return
    results = [requests.post(
        f'https://fcm.googleapis.com/v1/projects/{pid}/messages:send',
        headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'},
        json={'message': {'token': device,
              'notification': {'title': 'Aula de espanhol 📚',
                               'body': 'Cesar, hoje temos aula às seis horas.'},
              'data': {'url': APP_URL},
              'webpush': {'headers': {'Urgency': 'high'},
                          'fcm_options': {'link': APP_URL}}}}, timeout=30)
        for device in tokens]
    if not any(r.ok for r in results):
        raise RuntimeError('Não foi possível entregar o lembrete a nenhum aparelho.')
    saved = patch_field(token, base, path, {'lembreteEspanholData': {'stringValue': today}})
    saved.raise_for_status()
    print('Lembrete enviado.')

if __name__ == '__main__':
    main()
