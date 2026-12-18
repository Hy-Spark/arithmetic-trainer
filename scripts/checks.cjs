const { execFileSync } = require('node:child_process')
const { readdirSync } = require('node:fs')

for (const file of readdirSync('checks').sort()) {
  if (!file.endsWith('.cjs')) continue
  console.log('Running checks/' + file)
  execFileSync(process.execPath, ['checks/' + file], { stdio: 'inherit' })
}
