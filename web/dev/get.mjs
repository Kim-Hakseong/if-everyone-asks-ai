// node dev/get.mjs /seoul-gangnam [pattern] : status, headers and body (or matching lines) from the local server
const [p = '/', pat] = process.argv.slice(2), r = await fetch('http://127.0.0.1:8790' + p), t = await r.text()
console.log(r.status, r.headers.get('content-type'), t.length + ' characters')
console.log(pat ? t.split(/\n|(?<=>)/).filter((l) => new RegExp(pat).test(l)).slice(0, 60).join('\n') : t.slice(0, 6000))
