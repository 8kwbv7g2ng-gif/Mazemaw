//! {"name":"影のうつる壁","floor":0,"cam":[1.5,600,215,400],"key":[0.35,0.9,2.3,0.062],"keyCol":"#d8843c","lamps":[[-1.95,0.42,4.05,0.9,"#ff9d4d",1.0]],"fog":[430,220,0.03],"look":[1.5,0.8,1.0]}
// 影をうつす、ひろい壁。左の床に、灯火隊のランタン
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.15, 0.52); floorStone(p); wallStone(p, 6.4);
    vec2 l = lantern(p, vec3(-1.95, 0.22, 4.40), 1.25); add(l.x, l.y);
    columnStone(p - vec3(4.55, 0, 6.1), 0.36);
    rubble(p, vec3(2.4, 0, 5.7), 0.4, 0.18, 3.0);
    return R;
}
