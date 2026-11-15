"""Register the reviewed hover sources; build runtime atlases and explicit team head masks.

Run with Pillow. No model call: this is deterministic cel extraction/packing after imagegen cleanup.
"""
from pathlib import Path
import base64
import json
from PIL import Image, ImageFilter, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/bad-bomber'
WEB = ROOT / 'web'
W, H = 64, 80


def components(mask, width, height):
    seen = bytearray(width * height)
    parts = []
    for start, value in enumerate(mask):
        if not value or seen[start]:
            continue
        todo = [start]; seen[start] = 1; part = []
        while todo:
            i = todo.pop(); part.append(i); x, y = i % width, i // width
            for nx, ny in ((x-1,y), (x+1,y), (x,y-1), (x,y+1)):
                j = ny * width + nx
                if 0 <= nx < width and 0 <= ny < height and mask[j] and not seen[j]:
                    seen[j] = 1; todo.append(j)
        parts.append(part)
    return sorted(parts, key=len, reverse=True)


def extract(source, style):
    image = Image.open(source).convert('RGBA')
    frames = []
    for row in range(4):
        for col in range(4):
            cel = image.crop((round(col*image.width/4), round(row*image.height/4),
                              round((col+1)*image.width/4), round((row+1)*image.height/4)))
            alpha = cel.getchannel('A').point(lambda a: 255 if a >= 180 else 0)
            alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
            parts = components(list(alpha.getdata()), *cel.size)
            clean = Image.new('L', cel.size)
            if not parts:
                raise ValueError(f'Empty cel {source} {row} {col}')
            values = bytearray(cel.width*cel.height)
            # Keep the main silhouette and the nearby lit fuse, discard detached noise.
            for part in parts:
                if len(part) >= max(60, len(parts[0])*0.006):
                    for i in part:
                        values[i] = 255
            clean.frombytes(bytes(values)); cel.putalpha(clean)
            box = cel.getbbox()
            # The lower quarter contains the fixed hover chassis, not the raised arms/bomb.
            cart = clean.crop((0, box[3] - round((box[3]-box[1])*0.25), cel.width, box[3]))
            cb = cart.getbbox(); cart_width = cb[2]-cb[0]
            scale = 44/cart_width
            target_scale = 3 if style == 'hd' else 1
            canvas = Image.new('RGBA', (W*target_scale, H*target_scale))
            resample = Image.Resampling.LANCZOS if style == 'hd' else Image.Resampling.NEAREST
            size = (round(cel.width*scale*target_scale), round(cel.height*scale*target_scale))
            resized = cel.resize(size, resample)
            center_x = (cb[0]+cb[2])/2
            x = round((W/2-center_x*scale)*target_scale)
            y = round((76-box[3]*scale)*target_scale)
            canvas.alpha_composite(resized, (x,y))
            if style != 'hd':
                pixels = list(canvas.getdata())
                # Hard alpha and an exact low-resolution grid; original uses 5-bit RGB-like shading.
                canvas.putdata([(round(r/8)*8 if r < 248 else 255,
                                 round(g/8)*8 if g < 248 else 255,
                                 round(b/8)*8 if b < 248 else 255, 255 if a >= 128 else 0)
                                for r,g,b,a in pixels])
            # Chassis is a fixed material, never a player-tint region.
            pixels = canvas.load()
            for yy in range(65*target_scale, H*target_scale):
                for xx in range(W*target_scale):
                    r,g,b,a = pixels[xx,yy]
                    if g > max(r,b):
                        pixels[xx,yy] = (r,max(r,b),b,a)
            frames.append(canvas)
    # A fixed vehicle registration per direction. Lower chassis/pods cannot wobble during a throw.
    for row in range(4):
        s = 3 if style == 'hd' else 1
        chassis = frames[row*4].crop((0, 65*s, W*s, H*s))
        for col in range(1,4):
            frames[row*4+col].paste(chassis, (0,65*s))
    return frames


def head_mask(frame, index, style):
    small = frame.resize((W,H), Image.Resampling.NEAREST)
    pixels = list(small.getdata())
    green = [a > 100 and g-max(r,b) >= 30 for r,g,b,a in pixels]
    # The seated neck can join the green chest to the helmet. Split that connection before
    # finding material regions, and open tiny contact bridges where gloves touch the helmet.
    cuts = [49, 53, 51, 53] if style == 'original' else [53, 55, 53, 55]
    cut = cuts[index//4]
    mask = Image.new('L',(W,H)); mask.putdata([255 if v and i//W < cut else 0 for i,v in enumerate(green)])
    opened = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    parts = components(list(opened.getdata()),W,H)
    helmet = max((p for p in parts if max(i//W for i in p)>28),key=len)
    hx = sum(i%W for i in helmet)/len(helmet)
    hy = min(i//W for i in helmet)
    selected = set(helmet)
    antenna = []
    for part in parts:
        if part is helmet: continue
        cx = sum(i%W for i in part)/len(part); cy = sum(i//W for i in part)/len(part)
        if cy < hy-2 and (index//4 % 2 or abs(cx-hx)<6): antenna.append(part)
    if antenna:
        selected.update(min(antenna,key=lambda p:sum(i//W for i in p)/len(p)))
    others = [i for p in parts for i in p if i not in selected]
    # Antialiasing pixels follow the nearest material region, rather than painting over gloves.
    expanded=set(selected)
    for i,pixel in enumerate(pixels):
        if not pixel[3] or i//W >= cut: continue
        x,y=i%W,i//W
        head_distance=min((x-j%W)**2+(y-j//W)**2 for j in selected)
        other_distance=min(((x-j%W)**2+(y-j//W)**2 for j in others),default=1e9)
        if head_distance<=4 and head_distance<other_distance: expanded.add(i)
    # Hands raised beside the helmet can physically touch it in the generated windup pose.
    # These authored glove regions override connectivity so hands always take the team's colour.
    if index % 4 == 1:
        gloves = ([[18,26,6,6],[45,26,6,6]], [[16,39,5,6],[24,34,5,6]],
                  [[19,24,6,6],[46,24,6,6]], [[40,34,5,6],[46,37,5,6]]) if style == 'original' else (
                  [[18,28,6,8],[45,28,6,8]], [[14,40,5,6],[22,37,5,6]],
                  [[20,24,6,7],[44,25,6,7]], [[42,36,5,6],[49,38,5,6]])
        if style == 'hd' and index//4 in (0,2):
            # Follow the gloves' contours at the helmet contact instead of cutting a circle out
            # of the helmet. The silver elbow/upper-arm pixels do not need a tint mask.
            shapes = ([(14,28),(16,22),(20,22),(23,26),(22,29),(18,31),(14,31)],
                      [(42,23),(46,23),(49,27),(49,31),(45,31),(42,28)]) if index//4 == 0 else (
                      [(17,24),(19,19),(23,20),(25,24),(24,27),(20,29),(17,27)],
                      [(39,24),(41,20),(45,20),(48,24),(47,28),(43,29),(40,27)])
            exclusions=Image.new('1',(W,H)); draw=ImageDraw.Draw(exclusions)
            for shape in shapes: draw.polygon(shape,fill=1)
            excluded=list(exclusions.getdata());expanded={i for i in expanded if not excluded[i]}
        else:
            for cx,cy,rx,ry in gloves[index//4]:
                def glove_pixel(i):
                    x,y=i%W,i//W
                    if index//4 in (0,2) and y>28: return False
                    if index//4 == 1 and x>29: return False
                    if index//4 == 3 and x<39: return False
                    return ((x-cx)/rx)**2+((y-cy)/ry)**2 <= 1
                expanded = {i for i in expanded if not glove_pixel(i)}
    return expanded


def encode_mask(indices):
    bits = bytearray(W*H//8)
    for i in indices:
        bits[i>>3] |= 1 << (i&7)
    return base64.b64encode(bits).decode()


def pack(frames, scale):
    atlas = Image.new('RGBA',(W*4*scale,H*4*scale))
    for i,frame in enumerate(frames):
        atlas.paste(frame,((i%4)*W*scale,(i//4)*H*scale))
    return atlas


def main():
    sources = {style: extract(OUT/f'hover-{style}-clean.png',style) for style in ('original','hd','8bit')}
    masks = {style:[encode_mask(head_mask(sources[style][i],i,style)) for i in range(16)] for style in ('original','hd')}
    data = {}
    for style, name in (('original','badbomber'),('8bit','badbomber8')):
        atlas = pack(sources[style],1)
        path = WEB/'img'/f'{name}.png'; atlas.save(path)
        data[name] = dict(src='data:image/png;base64,'+base64.b64encode(path.read_bytes()).decode(),
                          frames=[[(i%4)*W,(i//4)*H,W,H,W//2,76] for i in range(16)],
                          seqs={}, recolor=True, fx='none')
        if style == 'original':
            data[name]['headMasks'] = masks['original']
            data[name]['hdHeadMasks'] = masks['hd']
    hd = pack(sources['hd'],3)
    hdpath = WEB/'hd/atlases/badbomber.png'; hd.save(hdpath)
    script = "AB_PIXELS('hd/atlases/badbomber.png','data:image/png;base64,"+base64.b64encode(hdpath.read_bytes()).decode()+"');\n"
    (WEB/'hd/atlases/badbomber.js').write_text(script,encoding='utf8')
    extra = dict(badbomber=dict(src='hd/atlases/badbomber.png',width=W*4,height=H*4,scale=3,arena=None,frames=16,bytes=hdpath.stat().st_size))
    (WEB/'data/badbomber.js').write_text('Object.assign(window.AB_SPRITES, '+json.dumps(data,separators=(',',':'))+');\nwindow.AB_EXTRA_HD = '+json.dumps(extra)+';\nwindow.AB_EXTRA_ORIGINAL = {badbomber8:true};\n',encoding='utf8')
    (OUT/'registration.json').write_text(json.dumps(dict(width=W,height=H,hotspot=[32,76],chassisFixedBelow=65,frames=16,styles=list(sources)),indent=2))
    print('Built Original/HD/8-bit atlases: 16 cels, fixed cockpit registration and explicit head masks.')


if __name__ == '__main__':
    main()
