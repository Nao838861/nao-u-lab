import subprocess,sys
o,cols,w,*A=sys.argv[1:]; cols=int(cols); w=int(w); h=w*9//16; f=[]; n=len(A)
for a in A: f+=['-i',a]
subprocess.run(['ffmpeg','-y','-loglevel','error',*f,'-filter_complex',''.join(f'[{i}]scale={w}:{h}[v{i}];' for i in range(n))+''.join(f'[v{i}]' for i in range(n))+(f'xstack=inputs={n}:fill=black:layout='+'|'.join(f'{(i%cols)*w}_{(i//cols)*h}' for i in range(n)) if n>1 else 'copy'),'-frames:v','1','-q:v','3',o])
