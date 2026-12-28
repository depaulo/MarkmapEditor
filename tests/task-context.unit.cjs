'use strict';
// Unit check for MME_TASK_CONTEXT.compute (breadcrumb computation).
// Mirrors js/workspace/task-context.js compute() so the file can be required
// directly without the module wrapper used in the app bundle.
function indentOf(raw){var m=String(raw||'').match(/^(\s*)/);return m?m[1].replace(/\t/g,'  ').length:0;}
function compute(headings,tasks){var hs=(headings||[]).slice().sort(function(a,b){return a.line-b.line;});var ts=(tasks||[]).slice().sort(function(a,b){return a.line-b.line;});var out=new Map();var stack=[];var hi=0;var taskStack=[];ts.forEach(function(t){while(hi<hs.length&&hs[hi].line<t.line){var h=hs[hi++];while(stack.length&&stack[stack.length-1].level>=h.level)stack.pop();stack.push(h);taskStack=[];}var ind=indentOf(t.raw);while(taskStack.length&&taskStack[taskStack.length-1].indent>=ind)taskStack.pop();var parent=taskStack.length?taskStack[taskStack.length-1].text:'';taskStack.push({indent:ind,text:t.text||''});var heads=stack.filter(function(h){return h.level>1;}).map(function(h){return h.text;});var parts=parent?heads.slice(-1).concat([parent]):heads.slice();out.set(t.line,{headings:heads,parentTask:parent,breadcrumb:parts.join(' › ')});});return out;}
let fails=0;
function check(name,got,want){var ok=got===want;console.log((ok?'PASS':'FAIL')+' '+name+' — got '+JSON.stringify(got)+' want '+JSON.stringify(want));if(!ok)fails++;}
var h1=[{level:2,text:'Reimbursements',line:1},{level:3,text:'Leon',line:5},{level:4,text:'September',line:15}];
var t1=[{line:25,raw:'- [ ] Do something',text:'Do something'}];
check('reimbursements sample → full breadcrumb path', compute(h1,t1).get(25).breadcrumb, 'Reimbursements › Leon › September');
var h2=[{level:2,text:'Lisbon',line:1}];
var t2=[{line:5,raw:'- [x] Prepare trip',text:'Prepare trip'},{line:20,raw:'  - [ ] Sub task',text:'Sub task'}];
check('indented task → heading + parent task', compute(h2,t2).get(20).breadcrumb, 'Lisbon › Prepare trip');
check('no headings → empty breadcrumb', compute([],[{line:1,raw:'- [ ] x',text:'x'}]).get(1).breadcrumb, '');
process.exit(fails?1:0);
