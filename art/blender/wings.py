"""Backpack, directional engines and three pairs of swept lifting surfaces.

All dimensions are in the torso frame. Each wing is one articulated subassembly.
"""


def make_wings(parent, i):
    shell = ('wine', 'navy', 'navy')[i]
    trim = ('red', 'blue', 'blue')[i]
    light = ('rose', 'white', 'ice')[i]
    shadow = ('#301f3c', '#162858', '#151d3e')[i]
    edge = ('#792a49', '#2151b6', '#183b98')[i]
    pack = pivot(parent, 'flight pack', (0, 0, 0))
    box(pack, 'Drive core', 'joint', (0, .98, -.76), (1.19, 1.15, .58), .095)
    box(pack, 'Dorsal bridge', shadow, (0, 1.46, -.91), (1.46, .32, .36), .056)
    hull(pack, 'Keel', shell, [(s*x, y, z) for s in (-1, 1) for x, y, z in (
        (.27, 1.56, -1.07), (.17, 1.31, -1.33), (.107, .53, -1.28),
        (.14, .29, -.998), (.25, .78, -.872))], .022)
    for n in range(3):
        box(pack, 'Cooling vane', 'joint', (0, 1.37+n*.068, -1.298+n*.071),
            (.296, .033, .082), .006)

    for s in (-1, 1):
        # Two short variable-area nozzles and an annular exhaust lip.
        x = .385*s
        hull(pack, 'Engine fairing', shell, [(x+s*a, y, z) for a, y, z in (
            (-.23, 1.43, -.87), (.27, 1.43, -.82), (.39, 1.25, -1.223),
            (.274, .849, -1.346), (.212, .427, -1.19), (-.222, .41, -.915),
            (-.171, .54, -1.32), (-.215, 1.25, -1.32))], .025)
        for name, color, za, zb, ra, rb in (
            ('Nozzle gimbal', 'black', -1.12, -1.368, .316, .314),
            ('Nozzle collar', edge, -1.347, -1.419, .33, .331),
            ('Jet bell', 'dark', -1.414, -1.57, .306, .274),
            ('Thermal lip', 'joint', -1.558, -1.607, .284, .282),
            ('Venturi', 'black', -1.606, -1.614, .234, .226),
            ('Plasma ring', '#8cdfff', -1.613, -1.618, .188, .182),
            ('Jet throat', '#143c83', -1.617, -1.624, .135, .139),
        ):
            rod(pack, name, color, (x, .93, za), (x, .93, zb), ra, rb, 12)
        pivot(pack, 'exhaust', (x, .93, -1.635))

        # The covers hinge at their top edges, independently of wing deployment.
        px = s*.831
        box(pack, 'Salvo cassette', shadow, (px, 1.522, -.815), (.402, .444, .547), .049)
        box(pack, 'Salvo rack', 'joint', (px, 1.526, -.541), (.348, .371, .055), .016)
        for dx, dy in ((-.08, .081), (.08, .081), (0, -.076)):
            rod(pack, 'Launch tube', 'black', (px+dx, 1.51+dy, -.522),
                (px+dx, 1.51+dy, -.474), .073, .061, 8)
        hatch = pivot(parent, 'hatch', (px, 1.724, -.45))
        box(hatch, 'Cassette door', edge, (0, -.194, 0), (.364, .397, .064), .019)
        box(hatch, 'Door lip', light, (0, -.333, .033), (.241, .033, .009), .002)

        if i == 2:
            tube = pivot(parent, 'back cannon', (s*1.098, 1.109, -1.183))
            hull(tube, 'Emitter rail', shadow, [(s*xx, yy, zz) for zz in (-.139, .139)
                for xx, yy in ((-.157, -.33), (.141, -.348), (.156, .414),
                               (.081, 1.196), (-.088, 1.235), (-.156, .276))], .012)
            box(tube, 'Emitter socket', 'black', (0, 1.228, 0), (.171, .041, .222), .008)
            box(tube, 'Emitter slit', '#7bceff', (0, 1.251, 0), (.056, .009, .159), .004)

        # u follows the swept span, d is the thickness normal to it, h is
        # measured from the torso base. Break up the broad faces with a low
        # longitudinal ridge so the panels catch grazing light from both sides.
        wing = pivot(parent, 'wing', (s*.66, 1.05, -1.0))
        cos_a, sin_a = ((.722, .692), (.762, .648), (.768, .64))[i]

        def point(u, h, d):
            return (s*(cos_a*u + sin_a*d), h-1.05, -sin_a*u + cos_a*d)

        def blade(name, color, outline, d=0, thick=.135, ridge=.035):
            pts = [point(u, h, d+k*thick*.5) for u, h in outline for k in (-1, 1)]
            if ridge:
                u = sum(p[0] for p in outline)/len(outline)
                h = sum(p[1] for p in outline)/len(outline)
                pts.extend(point(u, h, d+k*(thick*.5+ridge)) for k in (-1, 1))
            hull(wing, name, color, pts, min(.014, thick*.115))

        rod(wing, 'Wing trunnion', 'joint', (-s*.17, 0, 0), (s*.461, 0, -.229),
            .289, .274, 10)
        blade('Root knuckle', shadow, [(-.16, .92), (-.1, 1.46), (.49, 1.68),
            (1.41, 1.43), (1.12, .636), (.605, .39)], 0, .445, .042)

        if i == 0:
            # The red unit carries two large dark scimitars edged in red,
            # and shorter, more vertical inboard fins.
            blade('Scimitar', shadow, [(.45, 1.51), (1.75, 1.748), (2.15, 1.458),
                (3.997, -2.172), (3.72, -2.04), (1.784, -.303), (.843, .877)],
                -.108, .279, .082)
            blade('Dorsal spur', '#532744', [(1.13, 1.29), (1.404, 2.636),
                (1.578, 2.759), (1.871, 1.482), (1.73, .972)], -.089, .202, .069)
            blade('Spur bevel', 'wine', [(1.541, 2.742), (1.625, 2.68),
                (1.9, 1.485), (1.777, 1.428)], -.068, .217, .005)
            blade('Upper scarlet edge', 'red', [(1.741, 1.791), (2.036, 1.692),
                (2.314, 1.378), (3.12, -.182), (2.93, -.277), (1.854, 1.292)],
                -.079, .307, .028)
            blade('Ceramic band', '#ded6eb', [(2.93, -.277), (3.12, -.182),
                (3.926, -1.847), (3.79, -1.921)], -.078, .296, .008)
            blade('Scarlet tip', 'red', [(3.79, -1.921), (3.926, -1.847),
                (4.085, -2.19), (3.996, -2.204)], -.079, .262, .003)
            blade('Lower vane', '#472d4d', [(.3, 1.412), (1.093, 1.438),
                (1.66, .802), (2.312, -2.111), (2.142, -2.105), (.998, -.332)],
                .166, .214, .081)
            blade('Lower bevel', 'wine', [(1.252, 1.18), (1.791, .654),
                (2.315, -2.097), (2.182, -1.847)], .158, .228, .021)
            blade('Shoulder fairing', 'red', [(-.043, 1.077), (.276, 1.54),
                (1.033, 1.518), (1.371, 1.21), (.535, .571)], .22, .252, .034)

        elif i == 1:
            blade('Outer sweep', '#172e62', [(1.166, 1.469), (2.106, 1.90),
                (2.796, 1.929), (3.637, .48), (3.204, .221), (1.721, .681)],
                -.153, .241, .063)
            blade('Cobalt tip', 'blue', [(2.133, .998), (2.749, 1.003), (3.251, .456),
                (3.637, .48), (4.487, -.929), (4.435, -1.031), (2.142, .414)],
                -.145, .218, .024)
            blade('Median blade', shadow, [(.824, 1.275), (1.667, 1.482), (2.139, .882),
                (3.483, -1.91), (3.039, -1.736), (1.44, .022)], .075, .224, .065)
            blade('Porcelain stripe', 'white', [(1.476, 1.303), (1.95, 1.54),
                (3.815, -2.098), (3.382, -1.929)], .079, .237, .018)
            blade('Inboard stabilizer', '#1c3373', [(.473, 1.205), (1.275, 1.037),
                (1.876, .38), (2.006, -2.232), (1.895, -2.196), (.746, .027)],
                -.228, .146, .031)
            blade('High fin', edge, [(.15, 1.214), (1.522, 2.406), (1.63, 2.41),
                (1.94, 1.569), (1.05, .91)], -.026, .255, .071)
            blade('Swept crest', 'blue', [(.035, 1.214), (.772, 1.722), (2.984, 2.747),
                (2.761, 2.119), (1.736, 1.057), (.62, .657)], .188, .264, .091)
            blade('Wing shoulder', '#315ec2', [(.045, 1.065), (.833, 1.746),
                (1.293, 1.847), (.788, .994), (.22, .799)], .323, .141, .02)

        else:
            blade('Outer upper foil', edge, [(.837, 1.418), (1.658, 2.336),
                (2.715, 1.326), (3.881, .036), (3.747, .03), (2.328, .438)],
                -.213, .158, .034)
            blade('Outer blade', shadow, [(.899, 1.271), (1.651, 2.396), (2.434, 1.456),
                (4.087, -1.633), (3.862, -1.645), (1.872, .136)], -.025, .239, .075)
            blade('Outer blue spine', 'blue', [(1.345, 1.348), (2.083, 1.244),
                (3.992, -1.271), (4.143, -1.606), (3.99, -1.622), (1.868, .698)],
                -.018, .264, .02)
            blade('Inner blade', '#172e67', [(.358, 1.122), (1.209, 1.332),
                (1.8, .702), (2.441, -1.94), (2.317, -1.948), (.833, .262)],
                .089, .165, .055)
            blade('Inner blue spine', edge, [(1.225, 1.204), (1.881, .646),
                (2.465, -1.943), (2.362, -1.943)], .088, .195, .008)
            blade('Fin crown', 'blue', [(.346, 1.185), (1.511, 2.659), (1.711, 2.59),
                (1.983, 1.188), (1.571, .814), (.691, .676)], .134, .247, .074)
            blade('Fin cap', '#203067', [(1.481, 2.495), (1.714, 2.414), (2.461, 1.504),
                (2.708, .987), (1.816, 1.339)], .176, .169, .02)
