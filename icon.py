from PIL import Image, ImageDraw
img=Image.new('RGBA',(2048,2048))
draw=ImageDraw.Draw(img)
draw.rounded_rectangle((174,174,1874,1874),380,fill='#f0faf4')
draw.polygon([(432,652),(540,566),(1024,928),(1508,566),(1616,652),(1616,1470),(1300,1470),(1300,1080),(1024,1290),(748,1080),(748,1470),(432,1470)],fill='#126756')
draw.polygon([(432,652),(540,566),(1024,928),(786,1110)],fill='#70bf9e')
img.resize((1024,1024),Image.Resampling.LANCZOS).save('assets/Mello.icns')
