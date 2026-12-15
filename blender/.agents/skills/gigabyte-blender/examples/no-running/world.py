# world.py: builds the set for "No Running". Run with execute_blender_code AFTER `import gigabyte_kit as gb`.
import gigabyte_kit as gb
gb.util.clear_scene()
gb.look.setup(1080, 1920, 30, engine="EEVEE")
gb.look.apply("golden")
L = gb.town.quick(houses=6, seed=4)             # street along Y, houses h1..h6, spots street / road_walk_left/right
gb.town.car("truck", (2.4, 60, 0), face=-90, kind="icecream")   # the ice cream truck waits far down the road
gb.util.spot("truck_stop", (2.4, 8, 0), 90)
gb.util.spot("corner", (-6.5, -20, 0.18), 0)
gb.util.spot("far_walk", (-6.5, 14, 0.18), 0)
print("[GB] world ok")
