// Small dependency-free HEAD hygiene check. Report paths, line numbers, and
// categories only: never print offending contents. Not a history secret scanner.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const rules = [
  ['Credential in PostgreSQL URI', /postgres(?:ql)?:\/\/[^/\s"'<>]+:[^/\s"'<>]+@/i],
  ['Credential in Redis URI', /rediss?:\/\/[^/\s"'<>]+:[^/\s"'<>]+@/i],
  ['Provider-key signature', /(?:xkeysib-[A-Za-z0-9_-]{20,}|sk_(?:live|test)_[A-Za-z0-9]{15,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{30,})/],
  ['Credential-like URL query parameter', /https?:\/\/[^\s"'<>]*[?&](?:token|access_token|api[_-]?key|secret|password)=[A-Za-z0-9._~%+\/-]{10,}/i],
  ['Private-key signature', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/]
];
const paths=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const warnings=[];
for (const path of paths) {
  if(path==='scripts/check-secret-hygiene.mjs'||/\.(?:png|jpg|jpeg|webp|svg|ico|woff2?|pdf|lock)$/i.test(path))continue;
  const raw=readFileSync(path);
  if(raw.includes(0))continue;
  const lines=raw.toString('utf8').split(/\r?\n/);
  for (let i=0;i<lines.length;i++) {
    const line=lines[i];
    for(const [category,pattern] of rules)if(pattern.test(line))warnings.push({path,line:i+1,category});
    if(path==='.env.example'){
      const assignment=line.match(/^\s*#?\s*([A-Z][A-Z0-9_]*)\s*=(.*)$/);
      if(assignment&&/SECRET|PASSWORD|PASS|TOKEN|KEY|EMAIL_USER|DATABASE_URL|REDIS_URL/i.test(assignment[1])&&assignment[2].trim())
        warnings.push({path,line:i+1,category:'Nonblank credential template'});
    }
  }
  if(/(?:^|\/)\.env(?:\.|$)/.test(path)&&path!=='.env.example')warnings.push({path,line:0,category:'Unexpected tracked environment file'});
}
if(warnings.length){
  for(const {path,line,category} of warnings)console.error(`${path}:${line} - ${category}`);
  process.exitCode=1;
}else console.log('HEAD hygiene: no configured credential signatures or nonblank secret template fields.');
