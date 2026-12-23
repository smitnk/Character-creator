const validator=require('gltf-validator')
for(let file of process.argv.slice(2))validator.validateBytes(new Uint8Array(require('fs').readFileSync(file)),{maxIssues:50000}).then(r=>{
 const warnings=r.issues.messages.filter(x=>x.severity<=1)
 console.log(file,r.issues.numErrors,r.issues.numWarnings,[...new Set(warnings.map(x=>x.code))],warnings[0])
 if(r.issues.numErrors)process.exitCode=1
})
