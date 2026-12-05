#!/usr/bin/env python3
"""
Avisa os alunos (push) quando o RESUMO ANUAL deles é liberado.

O professor define a data em `schools/{escola}.resumo.liberarEm` (texto ISO com fuso, ex.: 2026-12-15T09:00:00-03:00),
no painel (aba "Resumo anual"). Este script roda em intervalos (GitHub Action agendada): para cada escola cuja data já
chegou e que ainda não foi avisada (`resumo.pushEm` vazio), manda UMA notificação para cada aluno que tem resumo pronto
(`students/{uid}/resumo/{ano}` existe) e grava `resumo.pushEm`, para não repetir. Se `resumo.push` for false, não avisa.

Uso:  python notify_resumo.py            (envia de verdade)
      DRY_RUN=1 python notify_resumo.py  (só mostra o que faria)
"""

import datetime
import json
import os
import sys

import requests
from google.oauth2 import service_account
import google.auth.transport.requests

ICON = "https://cezika-web.github.io/science-english-app/icons/icon-192.png"
APP_URL = "https://cezika-web.github.io/science-english-app/"
TITULO = "✨ Seu Science Highlights {ano} está pronto!"
CORPO = "{nome}, seus melhores momentos do ano e tudo o que você aprendeu estão esperando. Toque para ver."


CORPO_RECENTE = "{nome}, faz pouco tempo que a gente tem aula, mas o seu Science Highlights já está pronto. Toque para ver."


# ── funções puras (testadas em test_notify_resumo.py) ────────────────────────
def parse_iso(valor):
    """Texto ISO (com ou sem fuso) → datetime com fuso, ou None se não der para ler."""
    if not valor:
        return None
    try:
        d = datetime.datetime.fromisoformat(str(valor).replace("Z", "+00:00"))
    except ValueError:
        return None
    if d.tzinfo is None:  # sem fuso: vale o horário de Brasília
        d = d.replace(tzinfo=datetime.timezone(datetime.timedelta(hours=-3)))
    return d


def fv(campo):
    """Valor simples de um campo do Firestore REST ({'stringValue': ...}, {'booleanValue': ...})."""
    if not isinstance(campo, dict):
        return None
    for k in ("stringValue", "booleanValue", "integerValue", "doubleValue", "timestampValue"):
        if k in campo:
            return campo[k]
    return None


def resumo_da_escola(fields):
    """Campos do mapa `resumo` de uma escola → dict simples."""
    m = (fields.get("resumo", {}) or {}).get("mapValue", {}).get("fields", {})
    return {k: fv(v) for k, v in m.items()}


def deve_avisar(resumo, agora):
    """True se a data de liberação chegou, o push está ligado e ainda não foi enviado."""
    if not resumo:
        return False
    if resumo.get("push") is False:
        return False
    if resumo.get("pushEm"):
        return False
    quando = parse_iso(resumo.get("liberarEm"))
    return bool(quando and quando <= agora)


def tem_resumo(status, corpo):
    """True se o aluno tem resumo gravado e o professor não o tirou de quem recebe (`bloqueado`)."""
    return status == 200 and fv((corpo or {}).get("fields", {}).get("bloqueado", {})) is not True


def corpo_do_aviso(resumo_doc, nome):
    """Quem começou há pouco (`recente` no resumo) recebe o texto próprio."""
    recente = "mapValue" in (resumo_doc or {}).get("fields", {}).get("recente", {})
    return (CORPO_RECENTE if recente else CORPO).format(nome=nome)


def tokens_do_aluno(fields):
    tokens = []
    t = fv(fields.get("fcmToken", {})) or ""
    if t:
        tokens.append(t)
    for v in fields.get("fcmTokens", {}).get("arrayValue", {}).get("values", []):
        s = v.get("stringValue", "")
        if s and s not in tokens:
            tokens.append(s)
    return tokens


# ── Firestore / FCM ──────────────────────────────────────────────────────────
def get_headers():
    sa_info = json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT"])
    credentials = service_account.Credentials.from_service_account_info(
        sa_info,
        scopes=[
            "https://www.googleapis.com/auth/datastore",
            "https://www.googleapis.com/auth/firebase.messaging",
        ],
    )
    credentials.refresh(google.auth.transport.requests.Request())
    return {"Authorization": f"Bearer {credentials.token}", "Content-Type": "application/json"}, sa_info["project_id"]


def listar(base_url, headers, colecao):
    docs, token = [], None
    while True:
        params = {"pageSize": 300}
        if token:
            params["pageToken"] = token
        data = requests.get(f"{base_url}/{colecao}", headers=headers, params=params).json()
        docs.extend(data.get("documents", []))
        token = data.get("nextPageToken")
        if not token:
            return docs


def push(project_id, headers, token, titulo, corpo):
    return requests.post(
        f"https://fcm.googleapis.com/v1/projects/{project_id}/messages:send",
        headers=headers,
        json={
            "message": {
                "token": token,
                "notification": {"title": titulo, "body": corpo},
                "webpush": {
                    "notification": {"title": titulo, "body": corpo, "icon": ICON, "badge": ICON, "tag": "resumo-anual"},
                    "data": {"url": APP_URL + "?resumo=1"},
                    "fcm_options": {"link": APP_URL + "?resumo=1"},
                },
            }
        },
    )


def main():
    dry = os.environ.get("DRY_RUN") == "1"
    headers, project_id = get_headers()
    base_url = f"https://firestore.googleapis.com/v1/projects/{project_id}/databases/(default)/documents"
    agora = datetime.datetime.now(datetime.timezone.utc)

    escolas = [e for e in listar(base_url, headers, "schools") if deve_avisar(resumo_da_escola(e.get("fields", {})), agora)]
    if not escolas:
        print("Nenhuma escola com resumo para avisar agora.")
        return
    alunos = listar(base_url, headers, "students")

    for escola in escolas:
        sid = escola["name"].split("/")[-1]
        cfg = resumo_da_escola(escola.get("fields", {}))
        ano = int(cfg.get("ano") or 2026)
        print(f"── Escola {sid}: liberada em {cfg.get('liberarEm')} — avisando alunos (ano {ano})")
        enviados = falhas = sem_resumo = sem_token = 0
        for a in alunos:
            f = a.get("fields", {})
            if (fv(f.get("schoolId", {})) or "science-english") != sid:      # ex-alunos entram: vale ter resumo
                continue
            uid = a["name"].split("/")[-1]
            nome = fv(f.get("firstName", {})) or "Aluno"
            doc = requests.get(f"{base_url}/students/{uid}/resumo/{ano}", headers=headers)
            if not tem_resumo(doc.status_code, doc.json() if doc.status_code == 200 else None):
                sem_resumo += 1
                continue
            tokens = tokens_do_aluno(f)
            if not tokens:
                sem_token += 1
                continue
            for t in tokens:
                if dry:
                    print(f"   (dry-run) push para {nome}")
                    enviados += 1
                    continue
                r = push(project_id, headers, t, TITULO.format(ano=ano), corpo_do_aviso(doc.json(), nome))
                if r.status_code == 200:
                    enviados += 1
                else:
                    falhas += 1
                    print(f"   ❌ FCM {r.status_code}: {r.text[:160]}")
        print(f"   {enviados} push(es) enviado(s); {falhas} falha(s); {sem_resumo} sem resumo pronto; {sem_token} sem permissão de notificação")
        if dry:
            continue
        # marca como avisada (uma vez só); mesmo com falhas, para nunca repetir o aviso para quem já recebeu
        r = requests.patch(
            f"{base_url}/schools/{sid}",
            headers=headers,
            params={"updateMask.fieldPaths": "resumo.pushEm"},
            json={"fields": {"resumo": {"mapValue": {"fields": {"pushEm": {"timestampValue": agora.strftime("%Y-%m-%dT%H:%M:%SZ")}}}}}},
        )
        print("   pushEm gravado." if r.status_code == 200 else f"   ❌ não consegui gravar pushEm: {r.status_code} {r.text[:160]}")


if __name__ == "__main__":
    try:
        main()
    except KeyError as erro:
        print(f"Falta configuração: {erro}")
        sys.exit(1)
