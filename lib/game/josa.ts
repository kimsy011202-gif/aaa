// {name}, {name:이가} 같은 자리표시자를 이름의 받침에 맞는 조사와 함께 채운다.
const JOSA: Record<string, [string, string]> = {
  이가: ['이', '가'],
  은는: ['은', '는'],
  을를: ['을', '를'],
  과와: ['과', '와'],
  아야: ['아', '야'],
  이: ['이', ''],
  이랑: ['이랑', '랑'],
}

function hasBatchim(word: string) {
  const c = word.charCodeAt(word.length - 1)
  if (c < 0xac00 || c > 0xd7a3) return false
  return (c - 0xac00) % 28 !== 0
}

export function fillName(text: string, name: string) {
  return text.replace(/\{name(?::([가-힣]+))?\}/g, (_, j?: string) => {
    const pair = j ? JOSA[j] : undefined
    return pair ? name + (hasBatchim(name) ? pair[0] : pair[1]) : name
  })
}
