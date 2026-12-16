// Palette tools share the page's OKLab conversion and token model.
// Only the previews change under a vision filter. Exports use the original sRGB values.
function setupPaletteTools(){
  'use strict'
  const vision=$('#vision'), builder=$('#designer'), load=$('#local-photo')
  const photo=$('#source'), thumbnail=load.querySelector('canvas')
  const status=$('#extract-note'), generate=$('#generate')
  let revision=0
  const fields=[]
  const viewNames=[
    ['True colour','原色'], ['Protanopia','紅色盲'], ['Deuteranopia','綠色盲'],
    ['Tritanopia','藍色盲'], ['Greyscale','灰階']
  ]
  // Full-severity Machado et al. matrices, applied in linear sRGB.
  const matrices={
    protan:[.152286,1.052583,-.204868, .114503,.786281,.099216, -.003882,-.048116,1.051998],
    deutan:[.367322,.860646,-.227968, .280085,.672501,.047413, -.01182,.04294,.968881],
    tritan:[1.255528,-.076749,-.178779, -.078411,.930809,.147602, .004733,.691367,.3039],
    mono:[.2126,.7152,.0722, .2126,.7152,.0722, .2126,.7152,.0722]
  }
  function encode(n){
    const c=n<=.0031308?12.92*n:1.055*n**(1/2.4)-.055
    return Math.round(255*Math.max(0,Math.min(1,c)))
  }
  const hex=rgb=>rgb.map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase()
  function preview(c){
    const matrix=matrices[vision.value]
    if(!matrix) return c
    const [r,g,b]=c.rgb.split(' ').map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
    return colour(hex([0,3,6].map(i=>encode(r*matrix[i]+g*matrix[i+1]+b*matrix[i+2]))))
  }
  function fromLab([L,a,b]){
    const l=(L+.3963377774*a+.2158037573*b)**3
    const m=(L-.1055613458*a-.0638541728*b)**3
    const s=(L-.0894841775*a-1.291485548*b)**3
    return hex([
      4.0767416621*l-3.3077115913*m+.2309699292*s,
      -1.2684380046*l+2.6097574011*m-.3413193965*s,
      -.0041960863*l-.7034186147*m+1.707614701*s
    ].map(encode))
  }
  // Attach each seed to the closest lightness stop and keep its exact value.
  function ramp(value){
    const seed=colour(value.slice(1).toUpperCase()), [L,A,B]=seed.lab
    const stops=[.98,.94,.87,.79,.71,.62,.53,.44,.34,.23]
    const index=stops.reduce((best,v,i)=>Math.abs(v-L)<Math.abs(stops[best]-L)?i:best,0)
    const colours=stops.map((to,i)=>{
      if(i===index)return seed
      const amount=i<index?(1-to)/(1-L):to/L
      return colour(fromLab([to,A*amount,B*amount]))
    })
    return {colours,base:weights[index],weight:weights[index]}
  }

  // Quantize a small raster, then cluster its occupied bins in OKLab.
  // Seeding is deterministic. Sorting by coverage keeps the dominant colour first.
  function extract(data){
    const bins=new Map()
    for(let i=0;i<data.length;i+=4){
      const alpha=data[i+3]/255
      if(alpha<.1)continue
      const k=(data[i]>>3)*1024+(data[i+1]>>3)*32+(data[i+2]>>3)
      if(!bins.has(k)) bins.set(k,[0,0,0,0])
      const bin=bins.get(k)
      for(let j=0;j<3;j++)bin[j]+=data[i+j]*alpha
      bin[3]+=alpha
    }
    const pixels=Array.from(bins.values(),p=>{
      const value=colour(hex(p.slice(0,3).map(n=>Math.round(n/p[3]))))
      return {lab:value.lab,count:p[3]}
    }).sort((a,b)=>b.count-a.count)
    if(!pixels.length)return []
    const dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2
    let centres=[pixels[0].lab]
    while(centres.length<5){
      let next, score=0
      for(const p of pixels){
        const nearest=Math.min(...centres.map(c=>dist(p.lab,c)))
        const priority=nearest*Math.sqrt(p.count)
        if(nearest>.0016 && priority>score){next=p.lab;score=priority}
      }
      if(!next)break
      centres.push(next)
    }
    for(let iter=0;iter<9;iter++){
      const sums=centres.map(()=>[0,0,0,0])
      for(const p of pixels){
        let best=0,d=Infinity
        for(let j=0;j<centres.length;j++){
          const diff=dist(centres[j],p.lab)
          if(diff<d){d=diff;best=j}
        }
        for(let j=0;j<3;j++)sums[best][j]+=p.lab[j]*p.count
        sums[best][3]+=p.count
      }
      centres=sums.filter(s=>s[3]).sort((a,b)=>b[3]-a[3]).map(sum=>sum.slice(0,3).map(v=>v/sum[3]))
    }
    return centres.map(c=>'#'+fromLab(c))
  }

  for(let i=0;i<5;i++){
    const row=document.createElement('div')
    row.className='seed'
    row.innerHTML='<input type="color"><input type="text" required maxlength="7" pattern="#?[0-9A-Fa-f]{6}" autocomplete="off" spellcheck="false"><div class="sample-ramp" aria-hidden="true"></div>'
    const [picker,code]=row.querySelectorAll('input')
    const target=row.querySelector('.sample-ramp')
    function update(value,replace=true){
      value='#'+value.replace(/^#/,'').toUpperCase()
      if(replace)code.value=value
      picker.value=value
      const {colours,base}=ramp(value)
      target.replaceChildren(...colours.map((c,j)=>{
        const cell=document.createElement('i')
        cell.style.background=c.hex
        if(weights[j]===base)cell.className='base'
        return cell
      }))
    }
    picker.oninput=()=>update(picker.value)
    code.oninput=()=>{if(code.validity.valid)update(code.value,false)}
    code.onblur=()=>{if(code.validity.valid)update(code.value)}
    $('#seeds').append(row)
    fields.push({update,picker,code})
  }
  function translate(){
    $('#create span').textContent=cards.length>20?tx('Edit palette','編輯色卡'):tx('Create palette','自訂色卡')
    $('#designer-title').textContent=tx('Build a palette','建立色卡')
    $('#dismiss').ariaLabel=tx('Close','關閉')
    load.querySelector('b').textContent=tx('Choose or drop an image','選取或拖放圖片')
    load.querySelector('small').textContent=tx('PNG, JPEG or WebP · Processed on this device','PNG、JPEG 或 WebP · 只在本機處理')
    $('#builder-note').textContent=tx('Your five colour ramps stay in this tab. Export them to keep a copy.','五組色階只保留在本分頁，請匯出存檔。')
    generate.textContent=tx('Use palette','套用色卡')
    fields.forEach(({picker,code},i)=>{
      picker.ariaLabel=tx('Pick colour ','選擇顏色 ')+(i+1)
      code.ariaLabel=tx('Hex code ','十六進制色碼 ')+(i+1)
      code.title=tx('Six hexadecimal digits, e.g. #3A4FD1','六位十六進制色碼，例如 #3A4FD1')
    })
    vision.ariaLabel=tx('Colour vision preview','色覺模擬')
    Array.from(vision.options).forEach((o,i)=>o.textContent=tx(...viewNames[i]))
    $('#vision-note').hidden=vision.value==='normal'
    $('#vision-note').textContent=tx('Simulated preview. Codes, contrast scores and exports use the original colours.','色覺模擬只供預覽。色碼、對比度和匯出檔案均使用原色。')
  }
  vision.onchange=()=>{
    const left=track.scrollLeft
    render()
    track.scrollLeft=left
  }
  function note(message,failed=false){
    status.textContent=message
    status.classList.toggle('error',failed)
  }
  function showPhoto(visible){
    thumbnail.hidden=!visible
    load.querySelector('svg').toggleAttribute('hidden',visible)
  }
  $('#create').onclick=()=>{
    const seeds=cards.length>20?cards.slice(20):visible()
    fields.forEach(({update},i)=>{
      const item=seeds[i]
      update(item.colours[weights.indexOf(cards.length>20?item.base:item.weight)].hex)
    })
    note(tx('Choose a colour or enter its hex code. Each row creates ten shades.','選擇顏色或輸入色碼。每行會產生十個色階。'))
    showPhoto(false)
    builder.showModal()
  }
  $('#dismiss').onclick=()=>builder.close()
  builder.onclose=()=>{
    revision++
    generate.disabled=false
    thumbnail.width=1
    load.classList.remove('drag')
  }
  async function importFile(file){
    if(!file)return
    const id=++revision
    showPhoto(false)
    generate.disabled=false
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024){
      note(tx('Choose a PNG, JPEG or WebP up to 20 MB.','請選擇不超過 20 MB 的 PNG、JPEG 或 WebP。'),true)
      return
    }
    note(tx('Sampling the image…','正在擷取顏色…'))
    generate.disabled=true
    let bitmap
    try{
      bitmap=await createImageBitmap(file)
      if(id!==revision)return
      const factor=Math.min(1,144/Math.max(bitmap.width,bitmap.height))
      thumbnail.width=Math.max(1,Math.round(bitmap.width*factor))
      thumbnail.height=Math.max(1,Math.round(bitmap.height*factor))
      const context=thumbnail.getContext('2d',{willReadFrequently:true})
      context.drawImage(bitmap,0,0,thumbnail.width,thumbnail.height)
      const colours=extract(context.getImageData(0,0,thumbnail.width,thumbnail.height).data)
      if(!colours.length){
        note(tx('The image is transparent. Try another image.','圖片全透明，請試用其他圖片。'),true)
        return
      }
      colours.forEach((value,i)=>fields[i].update(value))
      showPhoto(true)
      note(colours.length===5?tx('Five colours sampled by coverage. Edit any swatch before applying.','已按佔比擷取五種顏色，套用前可修改色碼。'):
        tx('Updated the first '+colours.length+' of five rows. Other colours are unchanged.','已更新首 '+colours.length+' 行，其餘顏色保持不變。'))
    }catch{
      if(id===revision)note(tx('Could not read this image. Please try another file.','未能讀取圖片，請試用其他檔案。'),true)
    }finally{
      bitmap?.close()
      if(id===revision)generate.disabled=false
    }
  }
  load.onclick=()=>photo.click()
  photo.onchange=()=>{
    const file=photo.files[0]
    photo.value=''
    importFile(file)
  }
  load.ondragover=e=>{e.preventDefault();load.classList.add('drag')}
  load.ondragleave=()=>load.classList.remove('drag')
  load.ondrop=e=>{e.preventDefault();load.classList.remove('drag');importFile(e.dataTransfer.files[0])}
  $('#builder').onsubmit=e=>{
    e.preventDefault()
    if(generate.disabled)return
    fields.forEach(({picker},j)=>{
      const n=j+1,i=20+j
      cards[i]={...ramp(picker.value),i,name:'Tone '+n,key:'tone-'+n,role:'seed-'+n}
      chinese[i]=['色調 '+n,'自訂 '+n]
    })
    sets[4]=['Custom','自訂']
    page=4
    vision.value='normal'
    $('#set').value='group'
    builder.close()
    history.replaceState(null,'',location.pathname+location.search)
    render()
    $('#collections button[aria-pressed=true]').focus({preventScroll:true})
  }
  return {translate,preview}
}
