"""Confere as regras do aviso do resumo anual: quando avisar, quando NÃO avisar e como ler os campos do Firestore.
Rodar:  python .github/scripts/test_notify_resumo.py   (precisa de requests e google-auth instalados)
"""
import datetime
import importlib.util
import os
import sys
import types
import unittest

# O script importa requests/google-auth; para testar só as funções puras, usamos um substituto vazio se faltarem.
for nome in ("requests", "google", "google.oauth2", "google.oauth2.service_account", "google.auth", "google.auth.transport", "google.auth.transport.requests"):
    if nome not in sys.modules:
        try:
            __import__(nome)
        except ImportError:
            sys.modules[nome] = types.ModuleType(nome)

spec = importlib.util.spec_from_file_location("notify_resumo", os.path.join(os.path.dirname(__file__), "notify_resumo.py"))
nr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(nr)

BRT = datetime.timezone(datetime.timedelta(hours=-3))


def escola(liberar=None, push_em=None, push=None):
    campos = {}
    if liberar:
        campos["liberarEm"] = {"stringValue": liberar}
    if push_em:
        campos["pushEm"] = {"timestampValue": push_em}
    if push is not None:
        campos["push"] = {"booleanValue": push}
    return {"resumo": {"mapValue": {"fields": campos}}}


class AvisoResumo(unittest.TestCase):
    agora = datetime.datetime(2026, 12, 15, 12, 30, tzinfo=datetime.timezone.utc)   # 09:30 em Brasília

    def avisa(self, **kw):
        return nr.deve_avisar(nr.resumo_da_escola(escola(**kw)), self.agora)

    def test_chegou_a_hora(self):
        self.assertTrue(self.avisa(liberar="2026-12-15T09:00:00-03:00"))

    def test_ainda_nao_chegou(self):
        self.assertFalse(self.avisa(liberar="2026-12-15T10:00:00-03:00"))

    def test_data_sem_fuso_vale_brasilia(self):
        self.assertTrue(self.avisa(liberar="2026-12-15T09:00:00"))
        self.assertFalse(self.avisa(liberar="2026-12-15T09:45:00"))

    def test_nao_repete(self):
        self.assertFalse(self.avisa(liberar="2026-12-01T09:00:00-03:00", push_em="2026-12-01T12:05:00Z"))

    def test_push_desligado(self):
        self.assertFalse(self.avisa(liberar="2026-12-01T09:00:00-03:00", push=False))

    def test_sem_data_ou_data_ruim(self):
        self.assertFalse(self.avisa())
        self.assertFalse(self.avisa(liberar="amanhã"))
        self.assertFalse(nr.deve_avisar({}, self.agora))
        self.assertFalse(nr.deve_avisar(None, self.agora))

    def test_so_avisa_quem_recebe(self):
        self.assertTrue(nr.tem_resumo(200, {"fields": {}}))
        self.assertFalse(nr.tem_resumo(404, None))
        self.assertFalse(nr.tem_resumo(200, {"fields": {"bloqueado": {"booleanValue": True}}}))

    def test_texto_de_quem_comecou_ha_pouco(self):
        novo = {"fields": {"recente": {"mapValue": {"fields": {}}}}}
        self.assertIn("faz pouco tempo", nr.corpo_do_aviso(novo, "Ana"))
        for outro in ({"fields": {}}, {"fields": {"recente": {"nullValue": None}}}, None):
            self.assertNotIn("faz pouco tempo", nr.corpo_do_aviso(outro, "Ana"))

    def test_tokens_sem_repetir(self):
        f = {"fcmToken": {"stringValue": "a"}, "fcmTokens": {"arrayValue": {"values": [{"stringValue": "a"}, {"stringValue": "b"}]}}}
        self.assertEqual(nr.tokens_do_aluno(f), ["a", "b"])
        self.assertEqual(nr.tokens_do_aluno({}), [])


if __name__ == "__main__":
    unittest.main()
