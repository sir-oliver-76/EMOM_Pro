import { EX_DISPLAY_KEY_BY_NAME } from "./defaults.js";
/**
 * Built-in exercise database, equipment classification, aliases, and lookup helpers.
 */

export const EX_DB=[
  {id:'wall_pushups',name:'Wand-Liegestütze',pattern:'push',eq:'wall',equip:['bodyweight'],lvl:1,cue:'Hände schulterbreit an der Wand, Rumpf fest anspannen',easier:null,harder:'knee_pushups'},
  {id:'knee_pushups',name:'Knie-Liegestütze',pattern:'push',eq:'none',equip:['bodyweight'],lvl:1,cue:'Gerade Linie von Knie bis Schulter, Brust kontrolliert senken',easier:'wall_pushups',harder:'pushups'},
  {id:'pushups',name:'Liegestütze',pattern:'push',eq:'none',equip:['bodyweight'],lvl:2,cue:'Körper wie ein Brett, Ellbogen 45° nach hinten führen',easier:'knee_pushups',harder:'diamond_pushups'},
  {id:'diamond_pushups',name:'Diamant-Liegestütze',pattern:'push',eq:'none',equip:['bodyweight'],lvl:3,cue:'Daumen und Zeigefinger bilden ein Dreieck unter der Brust',easier:'pushups',harder:'archer_pushups'},
  {id:'archer_pushups',name:'Archer Push-ups',pattern:'push',eq:'none',equip:['bodyweight'],lvl:4,cue:'Einen Arm gestreckt zur Seite führen, tief zur Arbeitshand',easier:'diamond_pushups',harder:null},
  {id:'bench_dips',name:'Bank-Dips',pattern:'push',eq:'none',equip:['bodyweight'],lvl:1,cue:'Schultern weg von den Ohren, sauber bis 90° beugen',easier:null,harder:'dips'},
  {id:'dips',name:'Dips',pattern:'push',eq:'bar',equip:['bar'],lvl:3,cue:'Schultern tief drücken, Ellbogen eng nach hinten führen',easier:'bench_dips',harder:'pike_pushups'},
  {id:'pike_pushups',name:'Pike Push-ups',pattern:'push',eq:'none',equip:['bodyweight'],lvl:3,cue:'Hüfte hoch im umgekehrten V, Kopf kontrolliert vor die Hände',easier:'dips',harder:'wall_handstand_hold'},
  {id:'wall_handstand_hold',name:'Wall Handstand Hold',pattern:'push',eq:'wall',equip:['bodyweight'],lvl:4,cue:'Schultern aktiv herausdrücken, Bauch und Gesäß fest anspannen',easier:'pike_pushups',harder:'handstand_pushups'},
  {id:'handstand_pushups',name:'Handstand-Liegestütze (HSPU)',pattern:'push',eq:'wall',equip:['bodyweight'],lvl:4,cue:'Kontrolliert bis kurz über den Boden absenken, über Kopf hochdrücken',easier:'wall_handstand_hold',harder:null},

  {id:'superman_hold',name:'Superman Hold',pattern:'pull',eq:'none',equip:['bodyweight'],lvl:1,cue:'Brust und Beine leicht anheben, Schulterblätter zusammenziehen',easier:null,harder:'australian_pullups'},
  {id:'scapula_pulls',name:'Scapula Pull-ups',pattern:'pull',eq:'bar',equip:['bar'],lvl:1,cue:'Arme gestreckt lassen, Schulterblätter kraftvoll nach unten ziehen',easier:'superman_hold',harder:'australian_pullups'},
  {id:'australian_pullups',name:'Australian Pull-ups',pattern:'pull',eq:'bar',equip:['bar'],lvl:2,cue:'Körper gestreckt halten, Brust aktiv zur Stange ziehen',easier:'scapula_pulls',harder:'negative_pullups'},
  {id:'negative_pullups',name:'Negativ-Klimmzüge',pattern:'pull',eq:'bar',equip:['bar'],lvl:2,cue:'Oben kurz halten und 3–4 Sekunden kontrolliert ablassen',easier:'australian_pullups',harder:'chinups'},
  {id:'chinups',name:'Chin-ups',pattern:'pull',eq:'bar',equip:['bar'],lvl:3,cue:'Untergriff schulterbreit, Kinn sauber über die Stange ziehen',easier:'negative_pullups',harder:'pullups'},
  {id:'pullups',name:'Klimmzüge',pattern:'pull',eq:'bar',equip:['bar'],lvl:3,cue:'Kein Schwung, Brust Richtung Stange ziehen, Schultern tief',easier:'chinups',harder:'archer_pullups'},
  {id:'archer_pullups',name:'Archer Pull-ups',pattern:'pull',eq:'bar',equip:['bar'],lvl:4,cue:'Zu einer Hand hochziehen, den anderen Arm weit strecken',easier:'pullups',harder:'tucked_front_lever'},
  {id:'tucked_front_lever',name:'Tucked Front Lever',pattern:'pull',eq:'bar',equip:['bar'],lvl:4,cue:'Arme lang lassen, Rücken waagerecht unter der Stange halten',easier:'archer_pullups',harder:'muscle_ups'},
  {id:'muscle_ups',name:'Muscle-ups',pattern:'pull',eq:'bar',equip:['bar'],lvl:4,cue:'Explosiv bis zur Hüfte ziehen und schnell über die Stange drücken',easier:'tucked_front_lever',harder:null},

  {id:'wall_sit',name:'Wall Sit',pattern:'legs',eq:'wall',equip:['bodyweight'],lvl:1,cue:'Rücken flach an die Wand, Knie stabil im 90°-Winkel',easier:null,harder:'squats'},
  {id:'squats',name:'Squats',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:1,cue:'Knie in Zehenrichtung führen, Brust stolz und Fersen am Boden',easier:'wall_sit',harder:'lunges'},
  {id:'lunges',name:'Ausfallschritte',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:2,cue:'Aufrechter Oberkörper, hinteres Knie kontrolliert tief absenken',easier:'squats',harder:'bulgarian_split_squats'},
  {id:'bulgarian_split_squats',name:'Bulgarian Split Squats',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:3,cue:'Gewicht aufs vordere Bein, sauber tief und stabil hochdrücken',easier:'lunges',harder:'jump_squats'},
  {id:'jump_squats',name:'Jump Squats',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:3,cue:'Explosiv abspringen und weich über den Mittelfuß abfedern',easier:'bulgarian_split_squats',harder:'pistol_squats'},
  {id:'box_jumps',name:'Box Jumps',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:3,cue:'Mit Armschwung abspringen, weich und voll auf der Box landen',easier:'jump_squats',harder:'pistol_squats'},
  {id:'pistol_squats',name:'Pistol Squats',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:4,cue:'Standbein stabil halten, kontrolliert tief und kraftvoll hoch',easier:'jump_squats',harder:null},

  {id:'dead_bug',name:'Dead Bug',pattern:'core',eq:'none',equip:['bodyweight'],lvl:1,cue:'Unteren Rücken fest am Boden halten, gegengleich strecken',easier:null,harder:'plank'},
  {id:'plank',name:'Plank',pattern:'core',eq:'none',equip:['bodyweight'],lvl:1,cue:'Bauch und Gesäß fest anspannen, Becken nicht durchhängen lassen',easier:'dead_bug',harder:'side_plank'},
  {id:'side_plank',name:'Side Plank',pattern:'core',eq:'none',equip:['bodyweight'],lvl:2,cue:'Hüfte hoch drücken, Körper bildet eine gerade Seitenlinie',easier:'plank',harder:'hollow_hold'},
  {id:'knee_raises',name:'Knee Raises',pattern:'core',eq:'bar',equip:['bar'],lvl:2,cue:'Ohne Schwung hängen, Knie aus der Bauchspannung hochziehen',easier:'plank',harder:'hanging_leg_raises'},
  {id:'hollow_hold',name:'Hollow Body Hold',pattern:'core',eq:'none',equip:['bodyweight'],lvl:3,cue:'Lendenwirbelsäule fest in den Boden pressen, Rippen nach unten',easier:'side_plank',harder:'lsit'},
  {id:'hanging_leg_raises',name:'Hanging Leg Raises',pattern:'core',eq:'bar',equip:['bar'],lvl:3,cue:'Beine gestreckt heben, Pendeln aus den Schultern kontrollieren',easier:'knee_raises',harder:'lsit'},
  {id:'lsit',name:'L-Sit',pattern:'core',eq:'none',equip:['bodyweight'],lvl:4,cue:'Schultern aktiv nach unten drücken, Beine gestreckt auf Hüfthöhe',easier:'hollow_hold',harder:null},

  {id:'jumping_jacks',name:'Jumping Jacks',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:1,cue:'Leichtfüßig auf dem Vorfuß bleiben, gleichmäßiger Atemrhythmus',easier:null,harder:'high_knees'},
  {id:'high_knees',name:'High Knees',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:2,cue:'Knie zügig auf Hüfthöhe ziehen, Arme aktiv mitschwingen',easier:'jumping_jacks',harder:'mountain_climbers'},
  {id:'mountain_climbers',name:'Mountain Climbers',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:2,cue:'Schultern über den Händen halten, Knie zügig zur Brust ziehen',easier:'high_knees',harder:'burpees'},
  {id:'burpees',name:'Burpees',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:3,cue:'Ruhiges Tempo finden, sauber abstützen und explosiv aufrichten',easier:'mountain_climbers',harder:null},

  {id:'goblet_squats',name:'Goblet Squats',pattern:'legs',eq:'kettlebell',equip:['kettlebell'],lvl:1,cue:'Kettlebell eng vor der Brust halten, Ellbogen innen an den Knien',easier:'squats',harder:'kb_swings'},
  {id:'kb_swings',name:'Kettlebell Swings',pattern:'cardio',eq:'kettlebell',equip:['kettlebell'],lvl:2,cue:'Hüfte explosiv strecken, Arme führen die Kugel nur locker mit',easier:'goblet_squats',harder:'kb_clean_press'},
  {id:'kb_clean_press',name:'Kettlebell Clean & Press',pattern:'push',eq:'kettlebell',equip:['kettlebell'],lvl:3,cue:'Sauber in die Rack-Position umsetzen, dann stabil über Kopf drücken',easier:'db_shoulder_press',harder:null},

  {id:'db_rows',name:'Kurzhantel Rudern',pattern:'pull',eq:'dumbbell',equip:['dumbbell'],lvl:1,cue:'Rücken gerade halten, Hantel kontrolliert Richtung Hüfte ziehen',easier:'db_curls',harder:null},
  {id:'db_shoulder_press',name:'Kurzhantel Schulterdrücken',pattern:'push',eq:'dumbbell',equip:['dumbbell'],lvl:2,cue:'Rumpf fest anspannen, ohne Hohlkreuz sauber über Kopf drücken',easier:'db_lateral_raise',harder:'kb_clean_press'},
  {id:'db_deadlift',name:'Kurzhantel Kreuzheben',pattern:'legs',eq:'dumbbell',equip:['dumbbell'],lvl:2,cue:'Hüfte nach hinten schieben, Rücken neutral und Hanteln nah am Bein',easier:'db_lunges',harder:null},

  {id:'incline_pushups',name:'Incline Push-ups',pattern:'push',eq:'none',equip:['bodyweight'],lvl:1,cue:'Hände erhöht abstützen, Körper gerade und Brust kontrolliert senken',easier:'wall_pushups',harder:'pushups'},
  {id:'wide_pushups',name:'Wide Push-ups',pattern:'push',eq:'none',equip:['bodyweight'],lvl:2,cue:'Hände etwas weiter als schulterbreit, Brust tief und Rumpf fest halten',easier:'knee_pushups',harder:'diamond_pushups'},
  {id:'hand_release_pushups',name:'Hand-Release Push-ups',pattern:'push',eq:'none',equip:['bodyweight'],lvl:2,cue:'Brust ablegen, Hände kurz lösen und geschlossen als Brett hochdrücken',easier:'knee_pushups',harder:'diamond_pushups'},
  {id:'decline_pushups',name:'Decline Push-ups',pattern:'push',eq:'none',equip:['bodyweight'],lvl:3,cue:'Füße erhöht ablegen, Bauch fest und Brust kontrolliert absenken',easier:'pushups',harder:'pike_pushups'},

  {id:'reverse_snow_angels',name:'Reverse Snow Angels',pattern:'pull',eq:'none',equip:['bodyweight'],lvl:1,cue:'In Bauchlage Arme weit nach hinten führen und Schulterblätter aktiv schließen',easier:null,harder:'prone_swimmers'},
  {id:'prone_ytw',name:'Prone Y-T-W',pattern:'pull',eq:'none',equip:['bodyweight'],lvl:1,cue:'In Bauchlage Arme kontrolliert zu Y, T und W anheben, Nacken entspannt lassen',easier:null,harder:'superman_pulls'},
  {id:'back_extensions',name:'Back Extensions',pattern:'pull',eq:'none',equip:['bodyweight'],lvl:1,cue:'Oberkörper aus dem unteren Rücken ruhig anheben und oben kurz halten',easier:null,harder:'superman_pulls'},
  {id:'superman_pulls',name:'Superman Pulls',pattern:'pull',eq:'none',equip:['bodyweight'],lvl:2,cue:'Brust leicht anheben und Ellbogen kraftvoll Richtung Rippen ziehen',easier:'superman_hold',harder:'australian_pullups'},
  {id:'prone_swimmers',name:'Prone Swimmers',pattern:'pull',eq:'none',equip:['bodyweight'],lvl:2,cue:'Arme langsam über den Rücken zum unteren Kreuz und zurück führen',easier:'reverse_snow_angels',harder:'australian_pullups'},
  {id:'reverse_plank',name:'Reverse Plank',pattern:'pull',eq:'none',equip:['bodyweight'],lvl:2,cue:'Hüfte hoch drücken, Schulterblätter zusammenziehen und Linie halten',easier:'back_extensions',harder:'australian_pullups'},

  {id:'glute_bridge',name:'Glute Bridge',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:1,cue:'Fersen fest in den Boden, Hüfte bis zur Streckung anheben und oben spannen',easier:null,harder:'single_leg_glute_bridge'},
  {id:'sumo_squats',name:'Sumo Squats',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:1,cue:'Breiter Stand, Zehen leicht nach außen, Knie stabil nach außen drücken',easier:'wall_sit',harder:'lunges'},
  {id:'calf_raises',name:'Calf Raises',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:1,cue:'Langsam auf den Vorfuß drücken, oben kurz halten und kontrolliert senken',easier:null,harder:'squats'},
  {id:'reverse_lunges',name:'Reverse Lunges',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:2,cue:'Einen Schritt nach hinten setzen, vorderes Knie stabil über dem Fuß halten',easier:'squats',harder:'bulgarian_split_squats'},
  {id:'single_leg_glute_bridge',name:'Single-Leg Glute Bridge',pattern:'legs',eq:'none',equip:['bodyweight'],lvl:2,cue:'Becken gerade halten und kraftvoll über die Standferse nach oben drücken',easier:'glute_bridge',harder:'bulgarian_split_squats'},

  {id:'bird_dog',name:'Bird Dog',pattern:'core',eq:'none',equip:['bodyweight'],lvl:1,cue:'Gegengleich Arm und Bein lang strecken, Becken dabei völlig ruhig halten',easier:null,harder:'plank'},
  {id:'bicycle_crunches',name:'Bicycle Crunches',pattern:'core',eq:'none',equip:['bodyweight'],lvl:2,cue:'Schulter sauber zum gegenüberliegenden Knie drehen, nicht am Nacken ziehen',easier:'dead_bug',harder:'hollow_hold'},
  {id:'russian_twists',name:'Russian Twists',pattern:'core',eq:'none',equip:['bodyweight'],lvl:2,cue:'Oberkörper leicht zurücklehnen und kontrolliert aus der Taille rotieren',easier:'dead_bug',harder:'hollow_hold'},
  {id:'flutter_kicks',name:'Flutter Kicks',pattern:'core',eq:'none',equip:['bodyweight'],lvl:2,cue:'Unteren Rücken am Boden fixieren und Beine gestreckt kurz auf und ab bewegen',easier:'dead_bug',harder:'hollow_hold'},
  {id:'leg_raises',name:'Leg Raises',pattern:'core',eq:'none',equip:['bodyweight'],lvl:2,cue:'Beine gestreckt kontrolliert heben und ohne Hohlkreuz langsam absenken',easier:'dead_bug',harder:'hollow_hold'},

  {id:'butt_kicks',name:'Butt Kicks',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:1,cue:'Fersen locker und zügig Richtung Gesäß ziehen, Oberkörper aufrecht halten',easier:null,harder:'high_knees'},
  {id:'seal_jacks',name:'Seal Jacks',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:1,cue:'Arme waagerecht vor der Brust öffnen und schließen, leichtfüßig springen',easier:null,harder:'high_knees'},
  {id:'shadow_boxing',name:'Shadow Boxing',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:1,cue:'Locker auf den Füßen bleiben, schnelle saubere Kombinationen aus der Deckung',easier:null,harder:'mountain_climbers'},
  {id:'skater_jumps',name:'Skater Jumps',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:2,cue:'Seitlich explosiv abspringen und weich auf einem Bein stabil landen',easier:'jumping_jacks',harder:'burpees'},
  {id:'fast_feet',name:'Fast Feet',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:2,cue:'Leicht in die Knie, schnelle kurze Schritte auf dem Vorfuß halten',easier:'butt_kicks',harder:'burpees'},

  {id:'dead_hang',name:'Dead Hang',pattern:'pull',eq:'bar',equip:['bar'],lvl:1,cue:'Ruhig und stabil an der Stange hängen, Griff fest und Atmung gleichmäßig',easier:'superman_hold',harder:'active_hang'},
  {id:'active_hang',name:'Active Hang',pattern:'pull',eq:'bar',equip:['bar'],lvl:1,cue:'Arme lang lassen und Schultern aktiv von den Ohren weg nach unten ziehen',easier:'dead_hang',harder:'scapula_pulls'},
  {id:'incline_bar_pushups',name:'Incline Bar Push-ups',pattern:'push',eq:'bar',equip:['bar'],lvl:1,cue:'Hände schulterbreit an der niedrigen Stange, Körper als feste Linie absenken',easier:'wall_pushups',harder:'dips'},
  {id:'bar_knee_tucks',name:'Hanging Knee Tucks',pattern:'core',eq:'bar',equip:['bar'],lvl:2,cue:'Ohne Schwung hängen, Knie eng zur Brust einrollen und langsam senken',easier:'dead_hang',harder:'hanging_leg_raises'},

  {id:'kb_deadlift',name:'Kettlebell Deadlift',pattern:'legs',eq:'kettlebell',equip:['kettlebell'],lvl:1,cue:'Rücken gerade, Hüfte nach hinten schieben und Kugel eng am Körper heben',easier:'squats',harder:'goblet_squats'},
  {id:'kb_halo',name:'Kettlebell Halo',pattern:'core',eq:'kettlebell',equip:['kettlebell'],lvl:1,cue:'Rumpf fest halten und die Kugel langsam und eng um den Kopf kreisen lassen',easier:'dead_bug',harder:null},
  {id:'kb_rows',name:'Kettlebell Rows',pattern:'pull',eq:'kettlebell',equip:['kettlebell'],lvl:2,cue:'Oberkörper stabil vorbeugen, Kugel kontrolliert Richtung Hüfte ziehen',easier:'db_rows',harder:null},
  {id:'kb_floor_press',name:'Kettlebell Floor Press',pattern:'push',eq:'kettlebell',equip:['kettlebell'],lvl:2,cue:'Schultern stabil am Boden, Kugel kontrolliert und kraftvoll nach oben drücken',easier:'knee_pushups',harder:'kb_clean_press'},
  {id:'kb_thrusters',name:'Kettlebell Thrusters',pattern:'cardio',eq:'kettlebell',equip:['kettlebell'],lvl:3,cue:'Tiefe Kniebeuge direkt in einen explosiven Überkopf-Stoß überführen',easier:'goblet_squats',harder:null},

  {id:'db_curls',name:'Kurzhantel Curls',pattern:'pull',eq:'dumbbell',equip:['dumbbell'],lvl:1,cue:'Ellbogen eng am Körper halten, ohne Schwung sauber beugen und ablassen',easier:null,harder:'db_rows'},
  {id:'db_lateral_raise',name:'Kurzhantel Seitheben',pattern:'push',eq:'dumbbell',equip:['dumbbell'],lvl:1,cue:'Arme leicht gebeugt seitlich bis Schulterhöhe anheben, ruhig ablassen',easier:null,harder:'db_shoulder_press'},
  {id:'db_lunges',name:'Kurzhantel Ausfallschritte',pattern:'legs',eq:'dumbbell',equip:['dumbbell'],lvl:2,cue:'Hanteln seitlich ruhig tragen, aufrecht bleiben und Knie kontrolliert senken',easier:'lunges',harder:'db_deadlift'},
  {id:'db_russian_twist',name:'Dumbbell Russian Twist',pattern:'core',eq:'dumbbell',equip:['dumbbell'],lvl:2,cue:'Hantel eng vor der Brust halten und kontrolliert zu beiden Seiten rotieren',easier:'russian_twists',harder:null},
  {id:'db_thrusters',name:'Dumbbell Thrusters',pattern:'cardio',eq:'dumbbell',equip:['dumbbell'],lvl:3,cue:'Aus der tiefen Kniebeuge flüssig mit Hüftimpuls über Kopf drücken',easier:'db_shoulder_press',harder:null},
  {id:'jump_rope',name:'Seilspringen',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:1,cue:'Ellbogen eng am Körper, locker aus dem Handgelenk drehen und weich landen',easier:null,harder:'double_unders'},
  {id:'double_unders',name:'Double-Unders',pattern:'cardio',eq:'none',equip:['bodyweight'],lvl:3,cue:'Ruhig und aufrecht springen, Seil zweimal zügig aus dem Handgelenk schlagen',easier:'jump_rope',harder:null}
];
export const GEN_EQUIP_KEYS=['bodyweight','bar','kettlebell','dumbbell'];
export function getExEquip(ex){
  if(ex&&Array.isArray(ex.equip)&&ex.equip.length)return ex.equip;
  if(ex&&ex.eq==='bar')return ['bar'];
  if(ex&&ex.eq==='kettlebell')return ['kettlebell'];
  if(ex&&ex.eq==='dumbbell')return ['dumbbell'];
  return ['bodyweight'];
}
export function normalizeEquipSelection(input){
  const set=new Set();
  if(Array.isArray(input)){
    for(const raw of input){
      const v=String(raw||'').trim().toLowerCase();
      if(v==='none'||v==='wall'){set.add('bodyweight');continue;}
      if(GEN_EQUIP_KEYS.includes(v))set.add(v);
    }
  }else if(typeof input==='string'){
    const v=input.trim().toLowerCase();
    if(v==='bar'||v==='full'){set.add('bodyweight');set.add('bar');}
    else if(GEN_EQUIP_KEYS.includes(v))set.add(v);
    else set.add('bodyweight');
  }
  const norm=GEN_EQUIP_KEYS.filter(k=>set.has(k));
  return norm.length?norm:['bodyweight'];
}
export const EX_ALIASES=Object.freeze({
  'plank hold':'plank',
  'unterarmstütz':'plank',
  'seitstütz':'side_plank',
  'push-ups':'pushups',
  'pushups':'pushups',
  'pull-ups':'pullups',
  'pullups':'pullups',
  'chin-ups':'chinups',
  'hspu':'handstand_pushups',
  'handstand-liegestütze':'handstand_pushups',
  'handstand pushups':'handstand_pushups',
  'front lever':'tucked_front_lever',
  'muscle ups':'muscle_ups',
  'lunges':'lunges',
  'air squats':'squats',
  'kniebeugen':'squats',
  'hampelmann':'jumping_jacks',
  'kastensprünge':'box_jumps',
  'knieheben':'knee_raises',
  'jump rope':'jump_rope',
  'jumping rope':'jump_rope',
  'skipping':'jump_rope',
  'double unders':'double_unders',
  'dumbbell rows':'db_rows',
  'dumbbell shoulder press':'db_shoulder_press',
  'dumbbell deadlift':'db_deadlift',
  'dumbbell curls':'db_curls',
  'dumbbell lateral raise':'db_lateral_raise',
  'dumbbell lunges':'db_lunges',
  'wall push-ups':'wall_pushups',
  'knee push-ups':'knee_pushups',
  'diamond push-ups':'diamond_pushups',
  'bench dips':'bench_dips',
  'negative pull-ups':'negative_pullups'
});
export function findEx(nameOrId){
  if(!nameOrId)return null;
  if(typeof nameOrId==='object'&&nameOrId.id)return EX_DB.find(x=>x.id===nameOrId.id)||null;
  const q=String(nameOrId).trim().toLowerCase();
  if(!q)return null;
  const aliased=EX_ALIASES[q]||EX_DISPLAY_KEY_BY_NAME[q]||q;
  let hit=EX_DB.find(x=>x.id.toLowerCase()===aliased)||EX_DB.find(x=>x.name.toLowerCase()===q)||EX_DB.find(x=>x.name.toLowerCase()===aliased)||null;
  if(hit)return hit;
  if(typeof I18N_INLINE_DICTS==='object'&&I18N_INLINE_DICTS){
    for(const loc of ['en','de']){
      const exMap=I18N_INLINE_DICTS[loc]&&I18N_INLINE_DICTS[loc].ex;
      if(!exMap)continue;
      for(const [k,v] of Object.entries(exMap)){
        if(String(v||'').trim().toLowerCase()===q){
          hit=EX_DB.find(x=>x.id===k)||null;
          if(hit)return hit;
        }
      }
    }
  }
  return null;
}

export const COMMON=[
  ['Bodyweight',['Klimmzüge','Liegestütze','Dips','Pike Push-ups','Squats','Australian Pull-ups','Ausfallschritte','Hanging Leg Raises','Knee Raises','Burpees','Box Jumps','Plank','Mountain Climbers','L-Sit']],
  ['Calisthenics-Progressionen',['Wand-Liegestütze','Knie-Liegestütze','Diamant-Liegestütze','Archer Push-ups','Bank-Dips','Wall Handstand Hold','Handstand-Liegestütze (HSPU)','Superman Hold','Scapula Pull-ups','Negativ-Klimmzüge','Chin-ups','Archer Pull-ups','Tucked Front Lever','Muscle-ups','Wall Sit','Bulgarian Split Squats','Jump Squats','Pistol Squats','Dead Bug','Side Plank','Hollow Body Hold','Jumping Jacks','High Knees','Shadow Boxing','Seilspringen','Double-Unders']],
  ['Kettlebell',['Kettlebell Swings','Goblet Squats','Kettlebell Clean & Press','Turkish Get-up','Kettlebell Snatch','Kettlebell Rows']],
  ['Kurzhantel',['Kurzhantel Curls','Hammer Curls','Kurzhantel Schulterdrücken','Kurzhantel Seitheben','Kurzhantel Rudern','Kurzhantel Kreuzheben','Kurzhantel Ausfallschritte']]
];
