def arms(t,i):
    red=i==0
    coat='red' if red else 'white'
    rim='rose' if red else 'pearl'
    base='wine' if red else 'blue'
    for s in (-1,1):
        shoulder=pivot(t,'shoulder',(1.208*s,.926,0))
        def half(o,name,c,points,b=.016):
            hull(o,name,c,[(s*x,y,z) for x,y,z in points],b)
        rod(shoulder,'Shoulder bearing','joint',(-.291*s,0,0),(.341*s,0,0),.308,.378)
        # Sleeves are separate from the floating shoulder plates.
        half(shoulder,'Upper arm',coat,[(-.129,.08,.227),(.361,.091,.234),(.323,.08,-.263),(-.204,.019,-.29),
            (.057,-.587,.32),(.576,-.524,.234),(.502,-.52,-.218),(.029,-.625,-.167)],.031)
        half(t,'Shoulder / shell',base,[(.834,1.135,.061),(1.246,1.464,-.31),(2.001,1.645,-.151),
             (2.139,1.056,.064),(1.606,.758,.218),(1.083,.645,.289),(1.298,.84,-.459)],.017)
        half(t,'Shoulder / sail',rim if red else coat,[(.859,1.089,.481),(1.112,1.331,.41),
            (2.046,1.81,.287),(1.955,1.423,.463),(1.599,.871,.561),(1.077,.64,.572),
            (.927,.716,.422),(1.045,.956,-.104),(1.572,.85,.112),(2.061,1.594,.041)],.018)
        if red:
            half(t,'Shoulder / silver tip','pearl',[(1.085,1.32,.436),(2.072,1.818,.3),(2.107,1.656,.296),
                 (1.727,1.47,.447),(1.039,1.25,.428),(1.918,1.636,.055)],.01)
        elif i==2:
            half(t,'Shoulder / cobalt tip','blue',[(1.98,1.367,.232),(2.007,1.624,.19),
                  (2.185,1.448,.196),(2.094,1.121,.263),(1.783,1.019,.3),(1.84,1.313,-.02)])
        else:
            half(t,'Shoulder / inner plate','navy',[(.942,.68,.397),(1.44,.642,.427),(1.597,.844,.472),
                 (1.098,.782,.487),(1.105,.687,.16)])
        el=pivot(shoulder,'elbow',(s*.356,-.631,.037))
        rod(el,'Elbow','joint',(-.222,0,0),(.222,0,0),.222,.222)
        rod(el,'Forearm piston','dark',(0,.023,0),(.326*s,-.862,.375),.183,.202)
        half(el,'Gauntlet',coat,[(-.191,-.176,.311),(.267,-.111,.308),(.343,-.039,-.118),
             (-.236,-.219,-.117),(.029,-.914,.583),(.584,-.741,.536),(.546,-.764,.073),(-.042,-.919,.063)],.026)
        half(el,'Wrist',rim,[(.03,-.758,.545),(.558,-.689,.534),(.604,-.786,.577),
            (.04,-.957,.63),(-.053,-.94,.125),(.544,-.826,.062)],.02)
        hand=pivot(el,'grip',(.326*s,-1.126,.463))
        box(hand,'Fist','dark',(0,0,0),(.466,.448,.501),.081)
        box(hand,'Knuckles','joint',(.026*s,-.039,.206),(.376,.304,.183),.052)
        box(hand,'Thumb','joint',(-.193*s,.096,.158),(.166,.214,.28),.037)
        if s<0: rifle(hand)
        else: shield(el,i)

def rifle(hand):
    gun=pivot(hand,'beam rifle',(-.006,.062,.22))
    # From lowered parade pose to forward fire by a rotation about the wrist.
    axis=Vector((0,-.762,.648)).normalized()
    cross=Vector((0,.648,.762))
    def p(d,h=0,x=0):return axis*d+cross*h+Vector((x,0,0))
    def line(name,mat,d,end,h,sz,sz2=None):
        rail(gun,name,mat,p(d,h),p(end,h),sz,sz2,.018)
    line('Stock','barrel',-1.003,-.057,.26,(.271,.39),(.35,.548))
    line('Receiver','barrel',-.476,.914,.302,(.387,.604),(.325,.44))
    line('Barrel cover','barrel',.771,2.213,.324,( .417,.49),(.331,.398))
    line('Rail','barrel2',-.649,.39,.61,(.19,.164),(.174,.116))
    line('Foregrip','black',.496,.714,.012,(.16,.396))
    line('Trigger','black',-.24,.18,-.073,(.167,.219))
    rod(gun,'Emitter barrel','joint',p(2.121,.32),p(3.046,.32),.133,.12)
    rod(gun,'Emitter collar','barrel',p(2.05,.32),p(2.37,.32),.196,.17)
    rod(gun,'Bore','black',p(3.039,.32),p(3.066,.32),.094,.094)
    pivot(gun,'muzzle',p(3.085,.32))

def shield(el,i):
    shield=pivot(el,'shield',(.705,-.168,.422))
    # The edge is a true return face, visible from the rear in flight.
    def P(u,v,d):
        return (.644*u-.214*v+.764*d,v*1.108,-.764*u-v*.25+.644*d)
    outline=[(-.411,.569),(-.198,.912),(.286,.769),(.534,.352),(.456,-.681),(.219,-1.602),
             (.095,-1.816),(-.154,-1.783),(-.458,-.393)]
    def disc(name,c,profile,front,back,b=.017):
        hull(shield,name,c,[P(u,v,d) for u,v in profile for d in (front,back)]+[P(0,.143,front+.083)],b)
    disc('Aegis / back','joint',[ (u*.983,v*.956) for u,v in outline],-.046,-.204)
    disc('Aegis / rim','pearl' if i==0 else 'white',outline,.077,-.135)
    if i==0:
        disc('Aegis / inset','#563851',[(-.253,.566),(.227,.646),(.504,.24),(.322,-.84),(.048,-1.695),(-.106,-1.12),(-.25,-.216)],.183,.062)
        plate(shield,'Aegis / chevron','red',[P(u,v,.227) for u,v in [(-.242,.485),(.276,.552),(.42,.257),(-.102,.297)]],.042)
    elif i==1:
        disc('Aegis / inset','blue',[(-.193,.578),(.246,.529),(.415,.21),(.342,-.691),(.109,-1.267),(-.108,-.926),(-.286,.168)],.176,.069)
    else:
        disc('Aegis / recess','navy',[(-.241,.356),(-.037,.714),(.274,.45),(.343,.125),(.131,-1.084),(-.152,-.863)],.167,.051)
        disc('Aegis / ruby','ruby',[(-.08,.59),(.168,.513),(.294,.214),(.091,-.958),(-.117,-.759)],.213,.142)
