import { cuts, marks, identity } from './head-sculpt.js';
import { fieldHead, syncHelmet } from './headgear.js';
import { disposeTree } from './models.js';

const label=s=>s[0].toUpperCase()+s.slice(1);
const next=(values,current)=>values[(values.indexOf(current)+1)%values.length];

export function appearancePanel(ui,esc) {
  const g=ui.game,p=g.player,sp=g.U.species[p.species||0],seed=p.seed||7;
  const id=identity(sp,seed,p.look);
  const look={cut:id.cut,mark:id.mark};
  const item=p.pequip.suit;
  let helmet=false,back=false;
  function save() {
    p.look={...look};
    // A docked cabin can be layered over a paused ground mission.
    // Refresh both without rebuilding the rig or changing the weapon sockets.
    for (const mode of g.modes) {
      const actor=mode.pmesh;
      const old=actor?.userData.appearance;
      if (!old) continue;
      syncHelmet(actor,null);
      for (const part of [old.mount,old.collar]) {
        part.removeFromParent();
        disposeTree(part);
      }
      fieldHead(actor,sp,seed,null,mode.env.home?null:item,p.look);
    }
    if (!g.save(false)) ui.toast('Look applied for this session · save failed','#ffae77');
    ui.openMenu('character');
  }
  function show() {
    const actions=[];
    if (id.human) actions.push({label:'Hair · '+label(look.cut),fn:()=>{
      look.cut=next(cuts,look.cut); helmet=back=false; show();
    }});
    actions.push(
      {label:'Markings · '+label(look.mark),fn:()=>{
        look.mark=next([...marks,'none'],look.mark); helmet=back=false; show();
      }},
      {label:helmet?'Remove preview helmet':item?'Preview helmet · '+item.base:'No suit equipped',
        disabled:!item,fn:()=>{helmet=!helmet; show();}},
      {label:back?'Face front':'Turn around',fn:()=>{back=!back;show();}},
      {label:'Cancel',fn:()=>ui.openMenu('character')},
      {label:'Apply look',fn:save});
    ui.dialog(p.name,esc(sp.name)+' · Appearance',
      'Choose a look for your captain. Your suit determines the helmet you wear in the field.',
      actions,{species:sp.id,seed,role:'captain',look});
    ui.modal='appearance';
    ui.crewView.inspect(helmet?item:null,back?Math.PI+.235:.235);
  }
  show();
}
