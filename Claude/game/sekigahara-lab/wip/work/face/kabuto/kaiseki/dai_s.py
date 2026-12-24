import numpy as np
def smooth(Q):
    Q=np.asarray(Q,float);t=np.linspace(0,len(Q)-1,len(Q)*4);i=np.clip(t.astype(int),0,len(Q)-2);f=(t-i)[:,None];g=lambda j:Q[np.clip(j,0,len(Q)-1)];return .5*(2*g(i)+(g(i+1)-g(i-1))*f+(2*g(i-1)-5*g(i)+4*g(i+1)-g(i+2))*f**2+(3*g(i)-g(i-1)-3*g(i+1)+g(i+2))*f**3)
