import { readEventStream } from './reader'

const handle = readEventStream({
  // keywords: ['TEST'],
  onEvent(ev, evData) {
    console.log('[EVENT]', ev)
    // console.log(JSON.stringify(data))
    const text = (evData.data || '') as string
    if (ev === 'data') {
      // if (text !== '[DONE]') {
      //   const obj = JSON.parse(text)
      //   console.log('  [DATA_CH] => ch:', JSON.stringify(obj?.choices[0]?.text))
      // } else {
      //   console.log('  [DATA_DONE]')
      // }
      console.log({
        ...evData,
        data: shortText(text)
      })
    } else if (ev === 'error') {
      console.error(evData)
    } else {
      console.log({
        ...evData,
        data: shortText(text)
      })
    }
  }
})

function shortText(text: string) {
  return text.length <= 20
    ? text
    : [text.substring(0, 10), '......', text.substring(text.length - 10)].join('')
}

const texts = [
  'data: {"warning":"This model version',
  ' is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_comple',
  'tion","created":1695441758,"choices"',
  ':[{"text":":","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_complet',
  'ion","created":1695441758,"choices":',
  '[{"text":"\\n","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_complet',
  'ion","created":1695441758,"choices":',
  '[{"text":"\\n","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_complet',
  'ion","created":1695441758,"choices":',
  '[{"text":"\\"","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completi',
  'on","created":1695441758,"choices":[',
  '{"text":"工","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completi',
  'on","created":1695441758,"choices":[{"text":"作","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completi',
  'on","created":1695441758,"choices":[{"text":"上","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completi',
  'on","created":1695441758,"choices":[{"text":"的","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completi',
  'on","created":1695441758,"choices":[{"text":"挑","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completi',
  'on","created":1695441758,"choices":[{"text":"戰","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completion","created":1695441758,"choices":[{"text":"難","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completi',
  'on","created":1695441758,"choices":[{"text":"以","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completi',
  'on","created":1695441758,"choices":[{"text":"克","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_completi',
  'on","created":1695441758,"choices":[{"text":"服","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_complet',
  'ion","created":1695441758,"choices":[{"text":"\\"","index":0,"logprobs":null,"finish_reason":null}],"model":"text-davinci-003"}\n\ndata: {"warning":"This model version is deprecated. Migrate before January 4, 2024 to avoid disruption of service. Learn more https://platform.openai.com/docs/deprecations","id":"cmpl-81o8k8eXNpBfdurXzQ6QvblHqGtfi","object":"text_complet',
  'ion","created"',
  ':1695441758,"choices":[{"text":"","index":0,"logprobs":null,"finish_reason":"stop"}],"model":"text-davinci-003"}\n\n',
  'data: [DONE]\n\n',
  'event: TEST\n',
  'test : 9527\n',
  ' 7788 : xxx\n',
  '  99977::456\n\n',
  'event: TEST\n',
  'test 2 : 95027\n\n',
  'event: TEST\n',
  '7788:999'
]

const texts2 = [
  'event: START\n',
  'data: {"message":"Stream started"}\n\n',
  'data: {"info":"Processing data..."}\n\n',
  'event: DATA\n',
  'data: {"id":"1","value":"First data chunk"}\n\n',
  'data: {"id":"2","value":"Second data chunk"}\n\n',
  'event: END\n',
  'data: {"message":"Stream ended"}\n\n',
  'event: ERROR\n',
  'data: {"error":"An error occurred"}\n\n',

  'event: START\n',
  'data: {"message":"Stream started with no issues"}\n\n',
  'data: {"info":"Still processing..."}\n\n',
  'event: DATA\n',
  'data: {"id":"3","value":"Third data chunk"}\n\n',
  'data: {"id":"4","value":"Fourth data chunk"}\n\n',
  'event: END\n',
  'data: {"message":"Stream ended successfully"}\n\n',
  'event: ERROR\n',
  'data: {"error":"Another error occurred"}\n\n',
  'event: START\n',
  'data: {"message":"Stream started again"}\n\n',
  'data: {"info":"Processing more data..."}\n\n',
  'event: DATA\n',
  'data: {"id":"5","value":"Fifth data chunk"}\n\n',
  'data: {"id":"6","value":"Sixth data chunk"}\n\n',
  'event: END\n',
  'data: {"message":"Stream ended again"}\n\n',
  'event: ERROR\n',
  'data: {"error":"Yet another error occurred"}\n\n'
]
// console.log(texts.join(''))

const t0 = Date.now()
for (const text of texts2) {
  console.log('addText', text.length)
  handle.addText(text)
}
handle.end()
console.log('TTT', Date.now() - t0)
