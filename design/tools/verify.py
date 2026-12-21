#!/usr/bin/env python3
"""Verify the design export using Python's standard library."""
from pathlib import Path
import binascii, hashlib, json, re, struct, xml.etree.ElementTree as ET, zlib
ROOT=Path(__file__).resolve().parents[1]
EXPECTED={'background':'#F5F4F9','surface':'#FFFFFF','ink':'#131313','warm-blush':'#EEDBD1','soft-olive':'#8E9867','periwinkle':'#BEC8F9','sea-glass':'#C9E0DD','butter-yellow':'#F3DE8A','dusty-coral':'#E29480','cornflower':'#7DA3D6',
          'pistachio':'#C9DC9B','soft-apricot':'#F9D0AE'}

def png_info(file):
    data=file.read_bytes();assert data[:8]==b'\x89PNG\r\n\x1a\n',file
    pos=8;idat=[];width=height=0;chunks=[]
    while pos<len(data):
        length=struct.unpack('>I',data[pos:pos+4])[0];kind=data[pos+4:pos+8];body=data[pos+8:pos+8+length]
        crc=struct.unpack('>I',data[pos+8+length:pos+12+length])[0]
        assert crc==(binascii.crc32(kind+body)&0xffffffff),(file,kind)
        chunks.append(kind.decode())
        if kind==b'IHDR':width,height=struct.unpack('>II',body[:8])
        if kind==b'IDAT':idat.append(body)
        pos+=length+12
        if kind==b'IEND':break
    assert pos==len(data) and chunks[-1]=='IEND',file
    assert zlib.decompress(b''.join(idat)),file
    return {'width':width,'height':height,'crcValid':True,'decompressed':True}

def lum(h):
    channels=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    lin=[c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in channels]
    return sum(c*w for c,w in zip(lin,[.2126,.7152,.0722]))
def contrast(a,b):
    x,y=sorted([lum(a),lum(b)])
    return (y+.05)/(x+.05)

def main():
    tokens=json.loads((ROOT/'tokens/design-tokens.json').read_text());css=(ROOT/'tokens/design-tokens.css').read_text()
    assert tokens['color']==EXPECTED
    for k,v in EXPECTED.items():assert f'--itb-{k}: {v};' in css,(k,v)
    assert tokens['spacingPx']==[4,8,12,16,24,32]
    checks=[];ns={'s':'http://www.w3.org/2000/svg'}
    manifest=json.loads((ROOT/'verification/assets.json').read_text())
    report=json.loads((ROOT/'verification/render-report.json').read_text())
    assert len(manifest)==16 and len(report['assets'])==16
    for a,r in zip(manifest,report['assets']):
        file=ROOT/a['file'];tree=ET.parse(file);root=tree.getroot();text=file.read_text()
        assert r['file']==a['file'] and r['fontLoaded'] and not r['overflow'],a['file']
        assert float(root.attrib['width'])==a['width'] and float(root.attrib['height'])==a['height']
        assert 'font/ttf;base64,' in text and 'Plus Jakarta Sans' in text
        assert not root.findall('.//s:image',ns),'No reference image may be embedded in mockups'
        if '-prep-' in a['file'] or '02-cook' in a['file']:
            assert '½ cup' in text and '14 oz' in text and '1 medium' in text and '1 whole' in text
            assert 'https://meljoulwan.com/2011/05/08/paleo-pad-thai/' in text
        days=root.findall('.//*[@data-day]')
        if 'mosaic-' in a['file']:
            assert len(days)==26 and {int(d.attrib['data-day']) for d in days}==set(range(1,27))
            expected=26 if 'complete' in a['file'] else 9
            assert sum(d.attrib['data-banked']=='true' for d in days)==expected
        if 'finish-line' in a['file']:assert 'pathLength="26" stroke-dasharray="9 26"' in text
        png=png_info(file.with_suffix('.png'))
        assert (png['width'],png['height'])==(a['width']*2,a['height']*2)
        checks.append({'file':a['file'],'xmlValid':True,'embeddedFont':True,'textInCanvas':True,'png':png})
    contrasts={k:round(contrast(EXPECTED['ink'],v),2) for k,v in EXPECTED.items() if k!='ink'}
    assert min(contrasts.values())>=4.5
    assert contrast(EXPECTED['ink'],EXPECTED['surface'])>=4.5
    reference=ROOT/'private-reference/inspiration-original.png'
    assert reference.is_file() and 'private-reference/' in (ROOT/'.gitignore').read_text()
    # No accidental inspiration-image duplicates elsewhere in the bundle.
    refhash=hashlib.sha256(reference.read_bytes()).hexdigest()
    duplicates=[str(p.relative_to(ROOT)) for p in ROOT.rglob('*') if p.is_file() and hashlib.sha256(p.read_bytes()).hexdigest()==refhash]
    assert duplicates==['private-reference/inspiration-original.png'],duplicates
    result={'status':'pass','svgCount':16,'phoneMockupCount':14,'pngScale':2,'exactPaletteParity':True,'inkContrastRatios':contrasts,'whiteOnInkContrastRatio':round(contrast('#FFFFFF','#131313'),2),'contrastScope':'Only listed text foreground/background pairs; not a full WCAG audit.','originalReference':{'onlyLocation':duplicates[0],'sha256':refhash,'png':png_info(reference)},'overview':png_info(ROOT/'overview.png'),'assets':checks}
    (ROOT/'verification/asset-checks.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k not in ['assets','originalReference','overview']},indent=2))

if __name__=='__main__':main()
