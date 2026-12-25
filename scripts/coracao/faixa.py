import numpy as np
Z=np.load('out.npz'); n=np.array([.0101,.8505,.5258]); n/=np.linalg.norm(n); c=np.array([47.5,427.1,-48.6])@n
a=max((Z[k]@n).max() for k in Z.files if k.endswith('|v')); b=min((Z[k]@n).min() for k in Z.files if k.endswith('|v')); print('faixa',a-c,b-c,'corte',100*(a-c-5)/(a-b))
