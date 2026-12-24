import json
cam=lambda n,p,c,f=38,**k: dict(name=n,js=("document.getElementById('mFree').click();" )+f"window.cam([{p}],[{c}],{f}); return 0",steps=2,draw=20,**k)
json.dump([cam('a1544','1541,1290,3802','305,212,3342',t='15:44'),cam('b1542','1981,1988,4133','132,375,3445'),cam('c_low','700,240,2900','500,90,3700'),cam('d_over','0,5200,5200','0,100,0'),cam('e_west','315,2165,132','-2381,196,-629'),cam('f_east','-1500,900,-400','4000,60,300')],open('v1.json','w'))
