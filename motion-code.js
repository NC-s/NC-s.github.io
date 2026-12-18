const openCode=(()=>{const $0=id=>document.getElementById(id);const $1=$0("code-box"),$2=$0("code-preview"),$3=$0("code-source");const $4=$0("code-status"),$5=$0("copy-code");let $6;const $7=()=>`/* k = ${stiff.value}, c = ${damp.value}, m = 1 */
:root {
  --duration: ${document.documentElement.style.getPropertyValue("--duration")};
  --spring: cubic-bezier(.18, 1.2, .33, 1);
}
@supports (animation-timing-function: linear(0, 1)) {
  :root { --spring: ${springEasing.replaceAll(",",", ")}; }
}`;const $8=()=>`${$7()}

@keyframes spring-in {
  from { transform: translateY(22px) scale(.72) rotate(-18deg); }
  to { transform: translateY(0) scale(1) rotate(0deg); }
}
@media (prefers-reduced-motion: no-preference) {
  .spring-in { animation: spring-in var(--duration) var(--spring) both; }
}`;function $9(){$3.value=$8();$3.scrollTop=0;$3.setAttribute("aria-label","CSS");$5.textContent=tr("Copy CSS","\u8907\u88FD CSS");$0("code-note").textContent=tr("Apply the spring-in class to an element. The curve uses 101 samples.","\u5728\u5143\u7D20\u52A0\u5165 spring-in \u985E\u5225\u3002\u66F2\u7DDA\u63A1\u7528 101 \u500B\u53D6\u6A23\u9EDE\u3002");$4.textContent="";}$5.onclick=async()=>{let $b=false;try{await navigator.clipboard.writeText($3.value);$b=true;}catch{$3.focus();$3.select();try{$b=document.execCommand("copy");}catch{}}$4.textContent=$b?tr("Copied","\u5DF2\u8907\u88FD"):tr("Select and copy","\u8ACB\u9078\u53D6\u4E26\u8907\u88FD");clearTimeout($6);$6=setTimeout(()=>$4.textContent="",2500);};$0("save-code").onclick=()=>{const a=document.createElement("a");const $c="text/css";a.href=URL.createObjectURL(new Blob([$3.value+"\n"],{type:$c}));a.download="spring.css";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);};$0("close-code").onclick=()=>$1.close();$1.onclose=()=>$2.replaceChildren();function $a(){stop();$0("code-title").textContent=tr("Spring CSS","\u5F48\u7C27 CSS");$0("close-code").ariaLabel=tr("Close","\u95DC\u9589");$0("params").textContent="k "+stiff.value+" \xB7 c "+damp.value+" \xB7 "+Math.round(duration*1000)+" ms";$2.replaceChildren();{const $d=document.createElement("button");$d.id="play-code";$d.innerHTML="<i>"+star+"</i><span>"+tr("Replay","\u91CD\u64AD")+"</span>";const $e=document.createElement("style");$e.textContent=$8().slice($8().indexOf("@keyframes"));$2.append($e,$d);$d.onclick=()=>{const $f=$d.querySelector("i");$f.classList.remove("spring-in");void $f.offsetWidth;$f.classList.add("spring-in");};}$9();$1.showModal();$1.scrollTop=0;$0("play-code").click();}$0("export-curve").onclick=()=>$a();return $a;})();
