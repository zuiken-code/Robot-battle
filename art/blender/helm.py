def make_head(parent, i):
    """Three interchangeable flight helmets. The origin is between the ears."""
    ruby = i == 0
    crown = 'red' if ruby else 'white'
    rim = 'rose' if ruby else 'pearl'
    trim = 'wine' if ruby else 'ice'
    chin = ('rose', 'navy', 'red')[i]
    mask = 'wine' if ruby else 'pearl'

    def part(name, colour, points, bevel=.009):
        return hull(parent, name, colour, points, bevel)

    # The shell recedes at the temples so the tips of the eyes remain visible
    # from a three-quarter angle. The back is cut short above the neck joint.
    part('Helmet / shell', crown, [
        (0, .592, -.104), (0, .562, .191), (0, .352, .482),
        (0, .174, .522), (0, -.288, -.462),
        *[(s*x, y, z) for s in (-1, 1) for x, y, z in (
            (.298, .521, -.187), (.286, .496, .205),
            (.396, .327, .347), (.461, .205, .259),
            (.483, .185, -.142), (.336, .308, -.403),
            (.211, .095, -.502), (.387, -.253, -.286),
            (.446, -.165, .08), (.314, -.255, .28))]], .016)
    part('Helmet / nape', trim, [
        (s*x, y, z) for s in (-1, 1) for x, y, z in (
            (.173, .035, -.517), (.426, .073, -.318),
            (.456, -.192, -.178), (.371, -.363, -.407),
            (.195, -.411, -.473), (.25, -.302, -.041))])
    part('Helmet / face chassis', 'dark', [
        (s*x, y, z) for s in (-1, 1) for x, y, z in (
            (.387, .148, .349), (.19, .099, .551),
            (.326, -.285, .337), (.104, -.446, .48),
            (.128, -.444, .138), (.394, -.113, .022))])

    for side, label in ((-1, 'R'), (1, 'L')):
        def half(name, colour, points, bevel=.009):
            return part(name+' / '+label, colour,
                        [(side*x, y, z) for x, y, z in points], bevel)

        def visor(name, colour, xy, depth, inset, bevel):
            # Both the glass and the eye follow the same folded visor plane.
            points = [(side*x, y, inset-.435*x) for x, y in xy]
            if side < 0:
                points.reverse()
            plate(parent, name+' / '+label, colour, points, depth, bevel)

        half('Temple', rim, [
            (.366, .184, .249), (.477, .241, .143),
            (.568, .11, .117), (.568, .072, -.157),
            (.46, .081, -.28), (.585, -.215, .136),
            (.511, -.354, .205), (.531, -.201, -.172),
            (.381, -.332, -.174), (.362, -.287, .211)])
        rod(parent, 'Receiver / '+label, 'joint',
            (.526*side, -.065, -.015), (.597*side, -.065, -.015), .137, .117, 8)
        rod(parent, 'Receiver cap / '+label, trim,
            (.587*side, -.065, -.015), (.616*side, -.065, -.015), .096, .084, 8)

        visor('Visor', 'black',
              [(0, -.17), (.337, -.058), (.432, .064),
               (.431, .227), (0, .101)], .221, .615, .006)
        visor('Eye', 'glow',
              [(.061, -.023), (.089, -.094), (.312, -.007),
               (.385, .127), (.088, .009)], .028, .632, .004)
        pivot(parent, 'optic', (.217*side, .011, .541))

        # A hard overhang casts a real shadow across the visor.
        half('Brow', crown, [
            (0, .013, .661), (0, .315, .51),
            (.233, .368, .439), (.432, .313, .279),
            (.475, .218, .373), (.402, .172, .471),
            (.04, .027, .635), (.06, .153, .391),
            (.424, .135, .248)], .006)
        half('Cheek guard', rim, [
            (.251, -.036, .498), (.347, .004, .476),
            (.438, .13, .376), (.501, .063, .244),
            (.451, -.286, .326), (.365, -.39, .352),
            (.274, -.335, .467), (.219, -.159, .479),
            (.36, -.277, .192)])
        # The two dark cuts remain readable even with a very small portrait.
        for slot in range(2):
            y = -.098-.096*slot
            x = .331+.006*slot
            z = .459-.012*slot
            half('Cheek vent '+str(slot+1), 'dark', [
                (x-.026, y+.017, z+.025), (x+.035, y+.043, z-.016),
                (x+.036, y-.022, z-.018), (x-.021, y-.047, z+.022),
                (x, y, z-.065)], .003)
        half('Breather', mask, [
            (0, -.062, .645), (0, -.244, .692),
            (0, -.424, .558), (.228, -.078, .516),
            (.229, -.304, .494), (.119, -.436, .463),
            (.198, -.203, .337)], .006)
        if not ruby:
            half('Intake', 'navy', [
                (.226, -.107, .527), (.266, -.072, .506),
                (.265, -.264, .481), (.228, -.334, .498),
                (.207, -.212, .412)], .003)

        # Faceted blades, with a raised longitudinal ridge rather than flat cards.
        def blade(name, colour, base, tip, width, thick, bevel=.005):
            x, y, z = base
            X, Y, Z = tip
            length = ((X-x)**2+(Y-y)**2)**.5
            dx, dy = -(Y-y)/length, (X-x)/length
            def vertex(t, w, d):
                return (x+(X-x)*t+dx*w, y+(Y-y)*t+dy*w, z+(Z-z)*t+d)
            half(name, colour, [
                vertex(0, width*.49, 0), vertex(0, -width*.52, 0),
                vertex(.176, width*.55, 0), vertex(.215, -width*.51, 0),
                vertex(0, 0, thick), vertex(.225, 0, thick*.94),
                vertex(.19, 0, -thick), vertex(.927, 0, thick*.2),
                vertex(1, .015, 0), vertex(1, -.015, 0),
                vertex(.981, 0, -thick*.18)], bevel)
        if ruby:
            blade('Sun crest', 'gold', (.055, .143, .601), (1.155, .995, .26), .177, .063)
        elif i == 1:
            blade('Outer aerial', 'pearl', (.247, .245, .278), (1.17, .681, -.035), .108, .047)
            blade('Sky crest', 'white', (.046, .131, .575), (1.185, 1.048, .156), .191, .06)
        else:
            blade('Outer aerial', 'white', (.087, .212, .427), (1.174, .749, .178), .15, .05)
            blade('Sun crest', 'gold', (.063, .147, .586), (1.067, 1.045, .218), .143, .055)

    part('Jaw', chin, [
        (0, -.272, .68), (0, -.523, .547),
        *[(s*x, y, z) for s in (-1, 1) for x, y, z in (
            (.084, -.321, .645), (.087, -.453, .568),
            (.06, -.512, .469), (.057, -.329, .436))]], .006)
    part('Crest mount', ('wine', 'navy', 'red')[i], [
        (0, .008, .691), (0, .232, .726), (0, .346, .634),
        *[(s*x, y, z) for s in (-1, 1) for x, y, z in (
            (.103, .092, .645), (.156, .291, .615),
            (.11, .331, .426), (.078, .125, .463))]], .008)
    if i != 1:
        part('Dorsal aerial', '#626d9f' if ruby else 'pearl', [
            (0, .284, .667), (0, .525, .535), (0, 1.046, .111),
            *[(s*x, y, z) for s in (-1, 1) for x, y, z in (
                (.112, .314, .574), (.094, .47, .34),
                (.075, .442, .056), (.036, 1.031, .05),
                (.046, 1.035, .121))]], .007)
    else:
        part('Crown spike', 'gold', [
            (0, .196, .746), (0, .423, .724), (0, .815, .578),
            *[(s*x, y, z) for s in (-1, 1) for x, y, z in (
                (.079, .238, .697), (.093, .302, .566),
                (.083, .444, .557), (.019, .802, .533))]], .006)
