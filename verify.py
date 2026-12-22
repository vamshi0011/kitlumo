import fitz as f,glob,zipfile,xml.etree.ElementTree as ET,os,io
from PIL import Image
for path in sorted(glob.glob('[MD]*.*')):
 if 'rep' in path and not 'rep9' in path:continue
 if path.endswith('.pdf'):
  a=f.open(path);key=path[1:].split('-')[0];b=f.open(('1' if key.startswith('rep') or key=='target' else '3' if key=='strict' else key)+'.pdf')
  print(path,'pages',len(a),len(b),'text',all(p.get_text()==q.get_text() for p,q in zip(a,b)),'pixels',all(p.get_pixmap().samples==q.get_pixmap().samples for p,q in zip(a,b)))
 elif path.endswith('.docx'):
  z=zipfile.ZipFile(path);root=ET.fromstring(z.read('word/document.xml'));text=' '.join(v.text or '' for v in root.iter() if v.tag.endswith('}t'))
  print(path,'rows',len([v for v in root.iter() if v.tag.endswith('}tr')]),'words',len(text.split()),'preview',text[:145],text[-35:])
 elif path.endswith('.zip'):
  z=zipfile.ZipFile(path);print(path,[Image.open(io.BytesIO(z.read(n))).size for n in z.namelist()])
  assert len(z.namelist())==int(path[1:].split('-')[0].replace('table','3'))
  for n in z.namelist():
   im=Image.open(io.BytesIO(z.read(n)));im.load();assert im.format=='JPEG'
for file in ['D17','D33','Dp500','Mp100','Mrep9','Mtable']:
 a=f.open(file+'-compress-pdf.pdf');b=f.open(('1' if file=='Mrep9' else file[1:])+'.pdf')
 assert len(a)==len(b)
 for p,q in zip(a,b):
  assert p.get_text()==q.get_text() and p.get_pixmap().samples==q.get_pixmap().samples
for k in (0,2,5):
 z=zipfile.ZipFile(f'Mscan{k}-scanned-pdf-to-word-free.docx');root=ET.fromstring(z.read('word/document.xml'))
 text=' '.join(v.text or '' for v in root.iter() if v.tag.endswith('}t'))
 assert text.split()=='KITLUMO SAMPLE REPORT Student Number 12345678 English 85 Mathematics 92 Total Marks 177'.split(),text
assert 0<os.stat('Mtarget-compress-pdf.pdf').st_size<200000
for i in [17,33]:
 z=zipfile.ZipFile(f'D{i}-pdf-marksheet-to-word.docx')
 root=ET.fromstring(z.read('word/document.xml'))
 assert ' '.join(v.text or '' for v in root.iter() if v.tag.endswith('}t')).split()==' '.join(f'Page {k} Kitlumo 123456' for k in range(1,i+1)).split()
 assert not any(n.startswith('word/media/') and n.endswith(('.jpg','.png')) for n in z.namelist())
z=zipfile.ZipFile('Mtable-pdf-marksheet-to-word.docx')
root=ET.fromstring(z.read('word/document.xml'))
rows=[[v.text for v in row.iter() if v.tag.endswith('}t')] for row in root.iter() if row.tag.endswith('}tr')]
assert rows==[['Subject','Max marks','Score'],['English','100','85'],['Math','100','92'],['Science','100','81']],rows
print('Document checks passed')
