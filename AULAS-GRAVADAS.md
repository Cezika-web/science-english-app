# Aula gravada no pós-aula — preparação

O botão no leitor aparece somente quando o documento privado `students/{uid}/posaulas/{postId}` contém `aulaGravada.videoId`. O campo deve ser acrescentado a um pós-aula real, preservando todos os campos existentes. Os documentos não foram criados para não inventar datas, nem há links de vídeo nesta preparação. A área administrativa ainda não tem formulário para este campo.

Exemplo de estrutura (substitua os exemplos pelo ID do vídeo real e pelos segundos da edição final):

```json
{
  "aulaGravada": {
    "titulo": "Object pronouns",
    "videoId": "ID_DO_VIDEO",
    "perguntas": [
      {
        "segundos": 75,
        "enunciado": "I know Ana. I know ___.",
        "opcoes": ["she", "her", "hers"]
      }
    ]
  }
}
```

`videoId` é o identificador YouTube de 11 caracteres, não a URL. Use segundos numéricos reais, na versão final do vídeo. O vídeo não listado deve aceitar incorporação. Qualquer alternativa escolhida libera a continuação, sem mostrar gabarito; o professor explica no vídeo depois da pausa. A aluna não recebe uma avaliação automática; as respostas só ficam na memória enquanto o leitor está aberto e não são enviadas ao professor. Ao procurar uma posição adiante, o reprodutor apresenta na sequência as perguntas ainda não respondidas cuja marca tenha sido ultrapassada. Ao fechar, a sessão é reiniciada.

O código é uma preparação local e precisa de testes reais com vídeo não listado e com o login da aluna antes de publicação. Não altera o modelo de atividades nem cria registros ou dados para a Joyce.
