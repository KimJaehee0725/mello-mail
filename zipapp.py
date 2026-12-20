import os,sys,zipfile
arch=sys.argv[1]
base=f'out/Mello-darwin-{arch}'
with zipfile.ZipFile(f'dist/Mello-{arch}.zip','w',zipfile.ZIP_DEFLATED,compresslevel=4) as z:
    for root,dirs,files in os.walk(base):
        for name in dirs+files:
            file=os.path.join(root,name)
            relative=os.path.relpath(file,base)
            if os.path.islink(file):
                info=zipfile.ZipInfo(relative)
                info.create_system=3
                info.external_attr=0o120777<<16
                z.writestr(info,os.readlink(file))
            else:
                z.write(file,relative)
