import fitz as f,numpy as np,io
from PIL import Image,ImageDraw,ImageFont,ImageFilter
rng=np.random.default_rng(51)
d=f.open()
for i in range(33):
 p=d.new_page(width=500,height=550)
 a=Image.fromarray(rng.integers(0,256,(1000,1000,3),dtype=np.uint8))
 buf=io.BytesIO();a.save(buf,'PNG')
 p.insert_image(f.Rect(0,50,500,550),stream=buf.getvalue());p.insert_text((40,35),f'Page {i+1} Kitlumo 123456')
 if i in (0,2,16,32):d.save(str(i+1)+'.pdf')
for k in (0,2,5):
 im=Image.new('RGB',(1500,650),'white');draw=ImageDraw.Draw(im)
 for i,s in enumerate(['KITLUMO SAMPLE REPORT','Student Number 12345678','English 85 Mathematics 92','Total Marks 177']):
  draw.text((80,50+130*i),s,font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',80),fill='black')
 im.filter(ImageFilter.GaussianBlur(k)).save(f'scan{k}.pdf',resolution=150)
d=f.open()
for i in range(501):
 p=d.new_page();p.insert_text((60,40),f'Kitlumo page {i+1}')
 if i in (99,100,499,500):d.save(f'p{i+1}.pdf')
d=f.open();p=d.new_page()
for i,row in enumerate([['Subject','Max marks','Score'],['English','100','85'],['Math','100','92'],['Science','100','81']]):
 for j,s in enumerate(row):p.insert_text((40+j*170,40+i*32),s)
d.new_page();d.new_page().insert_text((40,40),'Final page');d.save('table.pdf')
d.save('locked.pdf',encryption=f.PDF_ENCRYPT_AES_256,owner_pw='sample',user_pw='sample')
open('bad.pdf','wb').write(b'%PDF-1.7\ninvalid file\n%%EOF')
open('empty.pdf','wb').close()
with open('oversize.pdf','wb') as out: out.truncate(110000001)
