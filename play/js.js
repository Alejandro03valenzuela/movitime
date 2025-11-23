// --------------------------------------
// main.js - IA agresiva + cuchillos + fuego
// --------------------------------------

const LEVELS = [
  { platforms:[{x:100,y:450,w:300},{x:450,y:370,w:200},{x:700,y:300,w:200}],
    enemies:[{x:550,y:320, face:'p1'}] },

  { platforms:[{x:50,y:480,w:220},{x:300,y:420,w:160},{x:600,y:350,w:250}],
    enemies:[{x:320,y:380, face:'p2'}] },

  { platforms:[{x:0,y:520,w:120},{x:160,y:460,w:220},{x:420,y:420,w:200},{x:680,y:360,w:220}],
    enemies:[{x:450,y:380,face:'p3'},{x:700,y:320,face:'p4'}] },

  { platforms:[{x:80,y:500,w:200},{x:340,y:440,w:200},{x:620,y:380,w:300}],
    enemies:[{x:360,y:400,face:'p5'}] },

  { platforms:[{x:0,y:520,w:180},{x:220,y:480,w:180},{x:460,y:440,w:200},{x:720,y:380,w:160}],
    enemies:[{x:240,y:430,face:'p1'},{x:540,y:400,face:'p2'}] }
];


// ---------------------------------------------------
// BOOT SCENE (carga de imágenes)
// ---------------------------------------------------
class BootScene extends Phaser.Scene {
  constructor(){ super('BootScene'); }

  preload(){
    this.load.image('tileset', '/mnt/data/3b4645d4-514b-486d-81d3-69cb0fc75e5c.png');
    this.load.image('player', 'assets/player.png');
    this.load.image('box', 'assets/box.png');

    // Ataque del jugador
    this.load.image('arrow', 'assets/arrow.png');

    // Proyectiles enemigos
    this.load.image('knife', 'assets/enemy/knife.png');
    this.load.image('fireball', 'assets/enemy/fireball.png');

    // Enemigos (caras)
    for (let i=1; i<=5; i++){
      this.load.image('p'+i, `assets/presidents/p${i}.png`);
    }
  }

  create(){
    this.scene.start('LevelScene',{levelIndex:0,score:0});
  }
}


// ---------------------------------------------------
// LEVEL SCENE
// ---------------------------------------------------
class LevelScene extends Phaser.Scene {
  constructor(){ super('LevelScene'); }

  init(data){
    this.levelIndex = data.levelIndex ?? 0;
    this.score = data.score ?? 0;
  }

  create(){

    // Fondo
    this.cameras.main.setBackgroundColor('#7ccba7');

    this.physics.world.setBounds(0, 0, 1024, 600);

    // ----------------------------
    // PLATAFORMAS
    // ----------------------------
    this.platforms = this.physics.add.staticGroup();
    this.platforms.create(512, 590, 'tileset')
      .setScale(2,0.15).refreshBody().setVisible(false);

    const level = LEVELS[this.levelIndex];

    level.platforms.forEach(p=>{
      const platform = this.add.tileSprite(p.x + p.w/2, p.y, p.w, 32, 'tileset');
      this.physics.add.existing(platform, true);
      this.platforms.add(platform);
    });


    // ---------------------------------
    // JUGADOR
    // ---------------------------------
    this.player = this.physics.add.sprite(100, 450, 'player')
      .setBounce(0.1)
      .setCollideWorldBounds(true);

    this.player.body.setSize(32,48);

    this.physics.add.collider(this.player, this.platforms);


    // ---------------------------------
    // CONTROLES
    // ---------------------------------
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.keyX = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.X); // disparo


    // ---------------------------------
    // FLECHAS DEL JUGADOR
    // ---------------------------------
    this.arrows = this.physics.add.group();


    // ---------------------------------
    // ENEMIGOS
    // ---------------------------------
    this.enemies = this.physics.add.group();

    level.enemies.forEach(e=>{
      const enemy = this.enemies.create(e.x, e.y, e.face);

      enemy.setCollideWorldBounds(true);
      enemy.setBounce(0);
      enemy.body.setSize(34,40);

      // Estados del enemigo
      enemy.nextKnife = 0;
      enemy.nextFire = 0;
      enemy.attackCooldown = 0;
    });

    this.physics.add.collider(this.enemies, this.platforms);


    // ---------------------------------
    // PROYECTILES ENEMIGOS
    // ---------------------------------
    this.enemyKnives = this.physics.add.group();
    this.enemyFires = this.physics.add.group();

    this.physics.add.overlap(this.player, this.enemyKnives, () => this.playerHit());
    this.physics.add.overlap(this.player, this.enemyFires, () => this.playerHit());


    // ---------------------------------
    // IA CADA 200ms
    // ---------------------------------
    this.time.addEvent({
      delay: 200,
      loop: true,
      callback: () => this.enemyAI()
    });


    // ---------------------------------
    // COLISIÓN flecha → enemigo
    // ---------------------------------
    this.physics.add.overlap(this.arrows, this.enemies, (arrow, enemy)=>{
      arrow.destroy();
      enemy.destroy();

      this.score += 10;
      this.scoreText.setText(`Puntos: ${this.score}`);
    });


    // ---------------------------------
    // HUD
    // ---------------------------------
    this.scoreText = this.add.text(16,16,`Puntos: ${this.score}`,{
      fontSize:'20px',
      fill:'#000'
    }).setScrollFactor(0);


    // ---------------------------------
    // META
    // ---------------------------------
    this.goal = this.physics.add.staticSprite(950, 520, 'box');
    this.physics.add.overlap(this.player, this.goal, this.nextLevel, null, this);


    // ---------------------------------
    // CÁMARA
    // ---------------------------------
    this.cameras.main.startFollow(this.player);
    this.cameras.main.setBounds(0,0,1024,600);
  }


  // ---------------------------------------------------
  // IA COMPLETA (persecución + ataques + proyectiles)
  // ---------------------------------------------------
  enemyAI(){
    const now = Date.now();

    this.enemies.children.iterate(enemy=>{
      if (!enemy || !enemy.active) return;

      const dx = this.player.x - enemy.x;
      const dist = Math.abs(dx);

      enemy.flipX = dx < 0;

      // DISTANCIA CORTA (cuerpo a cuerpo)
      if (dist < 80){
        enemy.setVelocityX(0);

        if (now > enemy.attackCooldown){
          this.playerHit();
          enemy.attackCooldown = now + 1200;
        }
        return;
      }

      // DISTANCIA MEDIA → Cuchillos
      if (dist >= 150 && dist < 300){
        enemy.setVelocityX(0);

        if (now > enemy.nextKnife){
          this.shootKnife(enemy);
          enemy.nextKnife = now + 1500;
        }
        return;
      }

      // DISTANCIA LEJOS → Bola de fuego
      if (dist >= 300 && dist < 550){
        enemy.setVelocityX(0);

        if (now > enemy.nextFire){
          this.shootFire(enemy);
          enemy.nextFire = now + 2500;
        }
        return;
      }

      // Si estás relativamente cerca → perseguir
      if (dist < 500){
        enemy.setVelocityX(dx > 0 ? 120 : -120);
        return;
      }

      // Lejos → patrulla suave
      enemy.setVelocityX(enemy.flipX ? -50 : 50);
    });
  }


  // -----------------------------------------
  // ATAQUE: disparo de cuchillo
  // -----------------------------------------
  shootKnife(enemy){
    const knife = this.enemyKnives.create(enemy.x, enemy.y - 10, 'knife');
    knife.body.allowGravity = false;

    const dir = (this.player.x > enemy.x) ? 1 : -1;

    knife.setVelocityX(300 * dir);
  }

  // -----------------------------------------
  // ATAQUE: disparo de bola de fuego
  // -----------------------------------------
  shootFire(enemy){
    const fire = this.enemyFires.create(enemy.x, enemy.y - 15, 'fireball');
    fire.body.allowGravity = false;

    const dir = (this.player.x > enemy.x) ? 1 : -1;

    fire.setVelocityX(200 * dir);
    fire.setVelocityY(-120); // arco
  }


  // ---------------------------------------------------
  // UPDATE (movimiento del jugador + flechas)
  // ---------------------------------------------------
  update(){
    const left = this.cursors.left.isDown || this.keyA.isDown;
    const right = this.cursors.right.isDown || this.keyD.isDown;

    if (left){
      this.player.setVelocityX(-200);
      this.player.flipX = true;
    }
    else if (right){
      this.player.setVelocityX(200);
      this.player.flipX = false;
    }
    else{
      this.player.setVelocityX(0);
    }

    if ((this.cursors.up.isDown || this.keySpace.isDown) && this.player.body.blocked.down){
      this.player.setVelocityY(-380);
    }

    // Disparo de flecha
    if (Phaser.Input.Keyboard.JustDown(this.keyX)){
      const arrow = this.arrows.create(this.player.x, this.player.y, 'arrow');
      arrow.body.allowGravity = false;
      arrow.setScale(0.55);
      arrow.setVelocityX(this.player.flipX ? -600 : 600);
    }
  }


  playerHit(){
    this.scene.restart({levelIndex:this.levelIndex, score:this.score});
  }


  // ---------------------------------------------------
  // SIGUIENTE NIVEL
  // ---------------------------------------------------
  nextLevel(){
    const next = this.levelIndex + 1;

    const msg = this.add.text(
      this.cameras.main.midPoint.x - 200,
      200,
      '✔ NIVEL COMPLETADO ✔\n\nPresiona ENTER para continuar',
      { fontSize:'32px', color:'#000', align:'center' }
    ).setScrollFactor(0);

    this.player.body.enable = false;

    const enter = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);

    enter.once('down', ()=>{
      if (next >= LEVELS.length){
        this.scene.start('LevelScene',{levelIndex:0,score:0});
      } else {
        this.scene.start('LevelScene',{levelIndex:next,score:this.score});
      }
    });
  }
}


// ---------------------------------------------------
// CONFIGURACIÓN PHASER
// ---------------------------------------------------
const config = {
  type: Phaser.AUTO,
  width: 1024,
  height: 600,
  parent: 'game',
  physics:{ default:'arcade', arcade:{ gravity:{y:900}, debug:false }},
  scene: [BootScene, LevelScene]
};

new Phaser.Game(config);
