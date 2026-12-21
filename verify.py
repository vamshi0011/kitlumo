import fitz as f,glob,zipfile,xml.etree.ElementTree as ET,os,io
from PIL import Image
for path in sorted(glob.glob('[MD]*.*')):
 if 'rep' in path and not 'rep9' in path:continue
 if path.endswith('.pdf'):
  a=f.open(path);key=path[1:].split('-')[0];b=f.open(('1' if key.startswith('rep') else '3' if key=='strict' else key)+'.pdf')
  print(path,'pages',len(a),len(b),'text',all(p.get_text()==q.get_text() for p,q in zip(a,b)),'pixels',all(p.get_pixmap().samples==q.get_pixmap().samples for p,q in zip(a,b)))
 elif path.endswith('.docx'):
  z=zipfile.ZipFile(path);root=ET.fromstring(z.read('word/document.xml'));text=' '.join(v.text or '' for v in root.iter() if v.tag.endswith('}t'))
  print(path,'rows',len([v for v in root.iter() if v.tag.endswith('}tr')]),'words',len(text.split()),'preview',text[:145],text[-35:])
 elif path.endswith('.zip'):
  z=zipfile.ZipFile(path);print(path,[Image.open(io.BytesIO(z.read(n))).size for n in z.namelist()])
