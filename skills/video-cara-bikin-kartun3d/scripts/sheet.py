import subprocess,glob,sys
fs=sorted(glob.glob(sys.argv[1]+'/*.jpg')); out=sys.argv[2]; cols=int(sys.argv[3]) if len(sys.argv)>3 else 7
args=[]
for f in fs: args+=['-i',f]
n=len(fs)
fc=''.join(f"[{i}]scale=270:480,drawtext=fontfile=web/Montserrat.ttf:text='{int(f.split('/f')[-1][:5])/30:.1f}s':x=8:y=8:fontsize=26:fontcolor=white:borderw=3[v{i}];" for i,f in enumerate(fs))
fc+=''.join(f'[v{i}]' for i in range(n))+f'xstack=inputs={n}:fill=black:layout='+'|'.join(f'{(i%cols)*270}_{(i//cols)*480}' for i in range(n))
subprocess.run(['ffmpeg','-v','error','-y',*args,'-filter_complex',fc,'-q:v','3',out],check=True)
