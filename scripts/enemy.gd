extends CharacterBody2D

signal defeated(enemy: Node2D)
var is_boss := false
var player: Node2D
var max_health := 70.0
var health := 70.0
var speed := 105.0
var attack_timer := 1.0
var hurt_timer := 0.0
var facing := -1.0

func _ready() -> void:
    if is_boss:
        max_health = 320
        health = max_health
        speed = 72
    z_index = 4

func _physics_process(delta: float) -> void:
    if not is_instance_valid(player): return
    hurt_timer = maxf(0, hurt_timer - delta)
    attack_timer -= delta
    var dx := player.position.x - position.x
    facing = signf(dx) if absf(dx) > 2 else facing
    if absf(dx) > (115 if is_boss else 78):
        position.x += facing * speed * delta
    elif attack_timer <= 0:
        player.take_damage(22 if is_boss else 12)
        attack_timer = 1.25 if is_boss else 1.55
    position.x = clampf(position.x, 40, 1240)
    position.y = 535

func take_damage(amount: float) -> void:
    health -= amount
    hurt_timer = 0.13
    if health <= 0: defeated.emit(self)

func _draw() -> void:
    var main := Color("#d8d1c5") if hurt_timer <= 0 else Color("#ffffff")
    draw_circle(Vector2(0, 7), 31 if is_boss else 23, Color(0, 0, 0, 0.3))
    # armor silhouette
    draw_colored_polygon(PackedVector2Array([Vector2(-18, -62), Vector2(18, -62), Vector2(29, -10), Vector2(-28, -10)]), Color("#4b2830") if is_boss else Color("#334b4b"))
    draw_line(Vector2(-8, -49), Vector2(12, -16), Color("#b38a58"), 4)
    draw_circle(Vector2(0, -76), 17 if is_boss else 13, main)
    draw_arc(Vector2(0, -82), 17 if is_boss else 13, PI, TAU, 20, Color("#171820"), 6)
    if is_boss:
        draw_line(Vector2(-18, -87), Vector2(-36, -105), Color("#c5a36d"), 7)
        draw_line(Vector2(18, -87), Vector2(36, -105), Color("#c5a36d"), 7)
    draw_line(Vector2(15 * facing, -48), Vector2(65 * facing, -76), Color("#cbd5d3"), 4)
    if is_boss:
        draw_rect(Rect2(-30, -115, 60, 5), Color("#452b30"))
        draw_rect(Rect2(-30, -115, 60 * health / max_health, 5), Color("#e35b51"))
