// Minimal stored ZIP for this offline XLSX demo. The paths below are fixed ASCII.
// Production builds the authorized artifact on the server with a maintained writer.
const crcTable=Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0)
  return v>>>0
})
function zipWorkbook(files){
  const encode=new TextEncoder(),parts=[],entries=[]
  let offset=0,centralSize=0
  for(const [path,xml] of Object.entries(files)){
    const body=encode.encode(xml),name=encode.encode(path)
    let crc=0xffffffff
    for(let i=0;i<body.length;i++)crc=(crc>>>8)^crcTable[(crc^body[i])&255]
    const head=new DataView(new ArrayBuffer(30))
    head.setUint32(0,0x04034b50,true)
    head.setUint16(4,20,true)
    head.setUint16(12,0x5d7e,true)
    head.setUint32(14,~crc,true)
    head.setUint32(18,body.length,true)
    head.setUint32(22,body.length,true)
    head.setUint16(26,name.length,true)
    const entry=new DataView(new ArrayBuffer(46))
    entry.setUint32(0,0x02014b50,true)
    entry.setUint16(4,20,true)
    new Uint8Array(entry.buffer,6,26).set(new Uint8Array(head.buffer,4))
    entry.setUint32(42,offset,true)
    parts.push(head,name,body)
    entries.push(entry,name)
    offset+=30+name.length+body.length
    centralSize+=46+name.length
  }
  const tail=new DataView(new ArrayBuffer(22))
  tail.setUint32(0,0x06054b50,true)
  tail.setUint16(8,entries.length/2,true)
  tail.setUint16(10,entries.length/2,true)
  tail.setUint32(12,centralSize,true)
  tail.setUint32(16,offset,true)
  return new Blob([...parts,...entries,tail],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
const spreadsheet='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relationship='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageNS='http://schemas.openxmlformats.org/package/2006'
function excelSheet(rows,widths,summary=false){
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const columns=widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')
  const data=rows.map((row,i)=>{
    const band=(!i||summary&&i===4),style=band?1:(i%2?0:2)
    const cells=row.map((value,j)=>{
      const ref=String.fromCharCode(65+j)+(i+1)
      const cell='<c r="'+ref+'" s="'+style+'"'
      if(typeof value==='number'&&Number.isSafeInteger(value))return cell+' t="n"><v>'+value+'</v></c>'
      return cell+' t="inlineStr"><is><t>'+escape(String(value))+'</t></is></c>'
    })
    return '<row r="'+(i+1)+'" ht="'+(band?26:21)+'" customHeight="1">'+cells.join('')+'</row>'
  }).join('')
  const extra=summary?'<mergeCells count="3"><mergeCell ref="A1:F1"/><mergeCell ref="A2:F2"/><mergeCell ref="A3:F3"/></mergeCells>':'<autoFilter ref="A1:'+String.fromCharCode(64+widths.length)+rows.length+'"/>'
  return '<worksheet xmlns="'+spreadsheet+'"><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="'+(summary?5:1)+'" topLeftCell="'+(summary?'A6':'A2')+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+columns+'</cols><sheetData>'+data+'</sheetData>'+extra+'</worksheet>'
}
function toolSummary(rows,periodText){
  const [count,runs,apps,people,failed]=activityCounts(rows)
  const summary=[
    ['SOCTools   /   Tool Usage Log   /   Sample data'],
    [periodText+'   ·   All matching actions across every page'],
    [number(runs)+' tool runs    ·    '+number(apps)+' app actions    ·    Callers count once per group'],
    [],['Tool or app','Type','Actions','Completed','Failed','Callers'],
    ['All matches','All',count,count-failed,failed,people]
  ]
  const byItem=new Map()
  for(const r of rows){
    if(!byItem.has(r.tool))byItem.set(r.tool,[])
    byItem.get(r.tool).push(r)
  }
  for(const [name,items] of [...byItem].sort((a,b)=>b[1].length-a[1].length)){
    const [n,,,distinct,errors]=activityCounts(items)
    summary.push([name,items[0].kind,n,n-errors,errors,distinct])
  }
  return summary
}
function excelFile(rows,periodText,report){
  const summary=report.summary(rows,periodText)
  const data=[report.headers,...rows.map(report.project)]
  const widths=report.widths
  const type='application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const styles='<styleSheet xmlns="'+spreadsheet+'"><fonts count="2"><font><sz val="11"/><color rgb="FF122643"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'+
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF154887"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEAF2FC"/></patternFill></fill></fills>'+
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
    '<cellXfs count="3">'+[0,2,3].map(fill=>'<xf numFmtId="0" fontId="'+(fill===2?1:0)+'" fillId="'+fill+'" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>').join('')+
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  const rels=pairs=>'<Relationships xmlns="'+packageNS+'/relationships">'+pairs.map(([kind,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+relationship+'/'+kind+'" Target="'+path+'"/>').join('')+'</Relationships>'
  return zipWorkbook({
    '[Content_Types].xml':'<Types xmlns="'+packageNS+'/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
      [['workbook','sheet.main'],['styles','styles'],['worksheets/sheet1','worksheet'],['worksheets/sheet2','worksheet']].map(([name,t])=>'<Override PartName="/xl/'+name+'.xml" ContentType="'+type+t+'+xml"/>').join('')+'</Types>',
    '_rels/.rels':rels([['officeDocument','xl/workbook.xml']]),
    'xl/workbook.xml':'<workbook xmlns="'+spreadsheet+'" xmlns:r="'+relationship+'"><sheets><sheet name="Summary" sheetId="1" r:id="rId1"/><sheet name="'+report.sheet+'" sheetId="2" r:id="rId2"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':rels([['worksheet','worksheets/sheet1.xml'],['worksheet','worksheets/sheet2.xml'],['styles','styles.xml']]),
    'xl/styles.xml':styles,
    'xl/worksheets/sheet1.xml':excelSheet(summary,[27,15,16,18,14,14],true),
    'xl/worksheets/sheet2.xml':excelSheet(data,widths)
  })
}
