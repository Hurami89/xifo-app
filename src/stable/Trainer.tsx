// Only the game can issue items, roll traits, spend energy or release a bird.
// Review selections against the same snapshot used to build the request.
import React, { useState } from 'react';
import { Image, Platform, View, StyleSheet } from 'react-native';
import { Btn, C, F, Field, Seg, T, Win } from '../ui';
import { ABILITIES, Bird, COLORS, Care, Extra, LOCATIONS, Service, away, birdName, care,
  detail, extras, sleeping, untilReport } from './raising';

const book: {names:Record<number,string>; banned:number[][]} = require('./names.json');
const names = Object.entries(book.names).map(([id,word]) => ({id:Number(id),word}));
const stories = ['Impatient', 'Curious', 'Worrisome', 'Youthful', 'Happy', 'Diligent'];
const dates = ['Gourmet', 'Sports', 'Hiking', 'Jeuno Tour'];
const focus = ['Strength', 'Endurance', 'Discernment', 'Receptivity'];
const cities = ['Hantileon', 'Zopago', 'Pulonono'];
const tabs = [
  {id:'trainer', label:'Stable'}, {id:'breed', label:'Breeding'},
  {id:'whistle', label:'Whistle'}, {id:'records', label:'Records'},
];
const handkerchief = ['None', 'Received', 'Returned', 'Complete', 'Cancelled', 'A day has passed'];
const quests = ['Your trainer will introduce the quest through a raising report as your bird grows.',
  'Speak to Hantileon in Southern San d’Oria.', 'Search on short, regular and long walks with your adult chocobo. Choose a walk under Care.',
  'You found the handkerchief. Bring it to Hantileon.', 'Quest complete. Register an adult or use a VCS card from a retired bird.'];
type Review = { title:string; note:string; order:Care; view:number; final?:boolean };
type Ask = (title:string, note:string, action:Service, arg?:number, slot?:number, last?:number, final?:boolean) => void;
type Props = {bird:Bird; now:number; busy:boolean; send:(order:Care)=>void};
const title = (x:Extra) => (x.label || 'Chocobo') + ' · ' + COLORS[x.b] + ' · #' + x.c;
const gil = (n:number) => n.toLocaleString() + ' gil';

// Use the same full serving that Biscuit carries in the scene.
const snackSheet = require('../../assets/stable/snack.png');
const motion: {food: Record<number, number>; sheets:{snack:number[]}} = require('./motion.json');
export function SupplyIcon({id, size=32}:{id:number;size?:number}) {
  const [,,cols,rows] = motion.sheets.snack;
  const row = motion.food[id] || 0;
  return <View style={[s.icon, {width:size,height:size}]}>
    <Image accessible={false} source={snackSheet} resizeMode="stretch" fadeDuration={0}
      style={{position:'absolute', width:size*cols, height:size*rows, left:0, top:-row*size,
        ...(Platform.OS === 'web' ? {imageRendering:'pixelated' as const} : {})}}/>
  </View>;
}

export function allowedName(first:number, last:number) {
  const a = book.names[first], b = book.names[last];
  return !!a && !!b && a.length + b.length <= 15 &&
    !book.banned.some(([x,y]) => x === first && y === last);
}

function Naming({ask}:{ask:Ask}) {
  const [part, edit] = useState(0);
  const [picked, pick] = useState([-1,-1]);
  const [filter, search] = useState('');
  const [page, turn] = useState(0);
  const rows = names.filter(n => n.word.toLowerCase().includes(filter.trim().toLowerCase()));
  const [a,b] = picked;
  const preview = (book.names[a] || '…') + (book.names[b] || '…');
  const change = (i:number) => {edit(i); search(''); turn(0);};
  return <>
    <T style={s.head}>Name your chocobo</T>
    <View style={s.row}>{picked.map((id,i) => <Btn key={i} active={part === i}
      label={(i ? 'Second' : 'First') + ' · ' + (book.names[id] || 'Choose')} onPress={() => change(i)} />)}</View>
    <Field accessibilityLabel="Search name parts" value={filter} placeholder="Search the trainer’s name list"
      onChangeText={v => {search(v); turn(0);}} />
    <View style={s.row}>{rows.slice(page*8,page*8+8).map(n =>
      <Btn small key={n.id} label={n.word} active={picked[part] === n.id} onPress={() => {
        pick(part ? [a,n.id] : [n.id,b]); change(1-part);
      }} />)}</View>
    <View style={s.row}>
      <Btn label="Back" small disabled={!page} onPress={() => turn(page-1)} />
      <T style={s.muted}>{rows.length ? (page+1)+' / '+Math.ceil(rows.length/8) : 'No matches'}</T>
      <Btn label="Next" small disabled={(page+1)*8 >= rows.length} onPress={() => turn(page+1)} />
    </View>
    <T style={s.body}>{preview}  ·  Choose two permitted parts, up to 15 letters in total.</T>
    <Btn primary label="Review name" disabled={!allowedName(a,b)}
      onPress={() => ask('Name your chocobo ' + preview + '?', 'This name is permanent.', 'name', a, b)} />
  </>;
}

// Descriptions explain the effect of feeding. Prices, eligibility and stock
// all come from the character's current home-world sheet.
const supplies: Record<number,[string,string,string]> = {
  4545:['Feed','Gysahl Greens','Raises fullness and affection.'],
  5605:['Feed','Sharug Greens','May improve strength or endurance.'],
  5606:['Feed','Azouph Greens','May improve discernment or receptivity.'],
  2210:['Feed','Vegetable Paste','Extra filling for a chick.'],
  2208:['Feed','Herb Paste','A chick remedy. Can lower affection in older birds.'],
  2211:['Feed','Carrot Paste','Filling chick food. Can change a stat.'],
  2209:['Feed','Worm Paste','Filling for chicks. Can lower a stat.'],
  534:['Care','Gausebit Grass','Treats injury.'],
  2201:['Care','Tokopekko Wildgrass','Treats illness.'],
  2202:['Care','Garidav Wildgrass','Treats a stomachache.'],
  2207:['Care','Celerity Salad','Treats multiple ailments.'],
  2346:['Care','Tornado Salad','Treats multiple ailments with less fullness.'],
  2206:['Care','Chocolixir','Restores energy.'],
  2345:['Care','Hi-Chocolixir','Restores energy with less fullness.'],
  2197:['Care','Chocotonic','Wakes a sleeping bird but lowers affection. Serve alone.'],
  4389:['Training','San d’Oria Carrot','May affect one of the four attributes.'],
  5607:['Training','Vomp Carrot','Helps strength and endurance at the expense of mental stats.'],
  5608:['Training','Zegham Carrot','Helps mental stats at the expense of strength and endurance.'],
  2203:['Training','Cupid Worm','Raises affection at the expense of physical stats.'],
  2205:['Training','Gregarious Worm','Provides energy but can lower mental stats.'],
  2204:['Training','Parasite Worm','Rerolls a gene and can lower a stat.'],
  2568:['Training','Lethe Consommé','May permanently erase a learned ability.'],
  2569:['Training','Lethe Potage','May permanently erase a learned ability.'],
};

export function stockFor(b:Bird) {
  const at = detail(b,'account');
  return (b.extras || []).filter(x => (x.key==='shop' || x.key==='auction') && supplies[x.a] &&
    Number.isInteger(x.b) && x.b>0 && x.b<=21474835 && x.c>=1 && x.c<=99).map(x=>{
      const [category,name,effect]=supplies[x.a];
      const held=b.foods.find(f=>f.id===x.a)?.count ?? extras(b,'risk').find(v=>v.a===x.a)?.b ?? 0;
      const max=at.b ? Math.min(x.c,Math.floor(at.a/x.b)) : 0;
      const source=x.key==='auction'?'Simulated AH':'NPC shop';
      return {...x,category,name,effect,held,max,source};
    }).sort((l,r)=>l.b-r.b || l.a-r.a);
}

function Supplies({bird:b,ask}:{bird:Bird;ask:Ask}) {
  const catalog=stockFor(b);
  const [group,filter]=useState('Feed');
  const [chosen,select]=useState(0);
  const [qty,amount]=useState(1);
  const item=catalog.find(x=>x.a===chosen);
  const account=detail(b,'account');
  if (item) {
    const cost=qty*item.b;
    return <>
      <View style={s.row}>
        <SupplyIcon id={item.a} size={40} />
        <T style={[s.head,s.flex]}>{item.name}</T>
        <Btn small label="All supplies" onPress={()=>select(0)} />
      </View>
      <T style={s.body}>{item.effect}</T>
      <T style={s.muted}>{item.source}  ·  {gil(item.b)} each  ·  {item.held} in inventory</T>
      <View style={[s.row,s.quantity]}>
        <Btn label="−" disabled={qty<=1} onPress={()=>amount(qty-1)} />
        <T accessibilityLiveRegion="polite" style={s.bold}>Quantity  {qty}</T>
        <Btn label="+" disabled={qty>=item.max} onPress={()=>amount(qty+1)} />
        <Btn label={'Max · '+item.max} disabled={!item.max} onPress={()=>amount(item.max)}/>
      </View>
      {item.c>1 && <View style={s.row}>{[1,3,6,12].filter(n=>n<=item.c).map(n=>
        <Btn key={n} style={s.flex} active={n===qty} label={'×'+n} disabled={n>item.max} onPress={()=>amount(n)} />)}</View>}
      <View style={s.ticket}>
        <View style={s.row}><T style={[s.bold,s.flex]}>Total</T><T style={s.head}>{gil(cost)}</T></View>
        {!account.b || qty>item.max ?
          <T style={s.alert}>{!account.b?'Free up an inventory slot first.':!item.max?'Not enough gil for one.':'Choose a smaller quantity.'}</T> :
          <View style={s.row}><T style={[s.muted,s.flex]}>After purchase</T><T style={s.body}>{gil(account.a-cost)}</T></View>}
      </View>
      <T style={s.muted}>Supplies go to inventory. Feed your bird separately under Care or Trainer.</T>
      <Btn wrap primary disabled={qty>item.max} label="Review purchase" onPress={()=>ask(
        'Buy '+qty+' × '+item.name+'?', b.name+' will spend '+gil(cost)+' at '+gil(item.b)+' each ('+item.source+
        '). The items go into inventory when the game confirms the order.', 'buy',item.a,item.b*100+qty)} />
    </>;
  }
  return <>
    <T style={s.head}>Chocobo supplies</T>
    {catalog.length ? <>
      <View style={s.row}>{['Feed','Care','Training'].map(g=><Btn key={g} small wrap style={[s.category,g==='Feed' && {flex:.8}]} label={g==='Care'?'Remedies':g}
        active={g===group} onPress={()=>filter(g)} />)}</View>
      <View style={s.inventory}>{catalog.filter(x=>x.category===group).map(x=><View key={x.a} style={s.supply}>
        <SupplyIcon id={x.a}/>
        <View style={s.flex}><T style={s.bold}>{x.name}</T>
          <T style={s.muted}>{x.source} · {x.held} held</T></View>
        <Btn label={gil(x.b)} textStyle={s.price} onPress={()=>{amount(1); select(x.a);}} />
      </View>)}</View>
      {!catalog.some(x=>x.category===group) && <T style={s.muted}>No eligible offers here. Check the other categories or your world’s auction house settings.</T>}
      <T style={s.muted}>The trainer shows the lower eligible unit price from NPC shops and the simulated auction house.</T>
    </> : <T style={s.muted}>No offers in this report. Refresh after logging in with the updated server and launcher.</T>}
  </>;
}


function Breeding({bird:b,ask}:{bird:Bird;ask:Ask}) {
  const [sire, male] = useState(0), [dam, female] = useState(0);
  const {a:price, b:ready, c:money} = detail(b,'romance');
  const ticket = extras(b,'ticket')[0], space = detail(b,'account').b;
  const males = extras(b,'sire'), females = extras(b,'dam');
  const father = males.find(v=>v.a===sire) ?? (males.length===1 ? males[0] : undefined);
  const mother = females.find(v=>v.a===dam) ?? (females.length===1 ? females[0] : undefined);
  if (ready) return <>
    <T style={s.head}>Finbarr’s nursery</T>
    <T style={s.body}>{ready <= b.at ? 'Your egg is ready.' : 'Pickup opens at ' + new Date(ready*1000).toLocaleString() + '. Refresh after the next JST midnight.'}</T>
    <Btn primary disabled={ready>b.at || !space} label="Collect bred egg"
      onPress={() => ask('Collect the egg?', 'Finbarr will place it in your inventory. Choose a city separately to begin raising it.', 'claim',ready)} />
  </>;
  return <>
    <T style={s.head}>{ticket ? ticket.label+' honeymoon' : 'Finbarr · Upper Jeuno'}</T>
    <T style={s.muted}>A date uses one ticket and two Chococards. The parents pass on genes and may pass on an ability. The egg is available after the next JST midnight.</T>
    {!ticket && <>
      <T style={s.bold}>Choose a plan · {gil(price)}</T>
      {dates.map((name,i) => <Btn key={name} label={name+' · '+focus[i]} disabled={!space || !price || money<price}
        onPress={() => ask('Buy a '+name+' ticket?', 'Spend '+gil(price)+' on a honeymoon ticket. This does not start the date.', 'ticket',i+1,price)} />)}
    </>}
    {([['Sire',males,father,male],['Dam',females,mother,female]] as const).map(([role,choices,selected,select]) =>
      <React.Fragment key={role}>
        <T style={s.bold}>{role} · Chococard {role==='Sire' ? 'M' : 'F'}</T>
        {choices.length ? choices.map(x=><Btn key={x.a} wrap active={selected?.a===x.a} label={title(x)}
          onPress={()=>select(x.a)}/>) : <T style={s.muted}>Missing from inventory. Issue a card under Records or obtain one in game.</T>}
      </React.Fragment>)}
    {ticket && <Btn label="Review honeymoon" primary disabled={!father || !mother} onPress={()=>{
      if (father && mother) ask('Start the '+ticket.label+' honeymoon?',
        'Finbarr will consume ticket #'+ticket.c+' and both cards, '+title(father)+' and '+title(mother)+'. This cannot be undone.',
        'date',ticket.a,father.a,mother.a);
    }} />}
  </>;
}

// Pack two 16-bit item IDs per field. The server unpacks, validates stock,
// applies trainer food priority and independently checks the forced flag.
export function prepareMeal(b:Bird, picked:number[]) {
  const options = [...b.foods, ...extras(b,'risk').map(x=>({id:x.a,name:x.label,count:x.b}))];
  const food = extras(b,'portion').map(x=>({...x,stock:options.find(f=>f.id===x.a)}))
    .filter(x=>x.stock && x.a!==2197);
  const sorted = picked.map(id=>food.find(f=>f.a===id)).filter((f): f is typeof food[number] => !!f)
    .sort((a,b)=>a.c-b.c);
  const valid = sorted.length===picked.length && sorted.length>=2 && sorted.length<=4 &&
    sorted.every(x=>picked.filter(n=>n===x.a).length<=(x.stock?.count || 0));
  const force = b.hunger+sorted.slice(0,-1).reduce((n,x)=>n+x.b,0)>=224;
  const pair = (i:number)=>(sorted[i]?.a || 0)+65536*(sorted[i+1]?.a || 0);
  return {food,valid,sorted,force,arg:pair(0),slot:pair(2)};
}

function Meal({bird:b, ask}:{bird:Bird;ask:Ask}) {
  const [picked,set] = useState<number[]>([]);
  const [open,expand] = useState(false);
  const {food,valid,sorted,force,arg,slot}=prepareMeal(b,picked);
  if (food.reduce((n,x)=>n+(x.stock?.count || 0),0)<2) return null;
  if (!open) return <Btn label="Prepare a meal · 2–4 items" onPress={()=>expand(true)} />;
  const menu = sorted.map(x=>x.stock?.name).join(' + ');
  const warning = (force?' Feeding while full can cause a stomachache. Full portions give no energy.':'')+
    (picked.includes(2204)?' Parasite Worm rerolls a gene and can lower a stat.':'')+
    (picked.some(id=>id===2568 || id===2569)?' Lethe may permanently erase an ability.':'');
  return <>
    <T style={s.head}>Build a meal · {picked.length}/4</T>
    <T style={s.muted}>The trainer decides the serving order. Serve Chocotonic separately.</T>
    {food.map(x=>{
      const left=(x.stock?.count || 0)-picked.filter(n=>n===x.a).length;
      return <Btn key={x.a} wrap disabled={picked.length===4 || left<1}
        label={'Add '+x.stock?.name+' · '+Math.max(0,left)+' left'} onPress={()=>set([...picked,x.a])}/>;
    })}
    {!!menu && <T style={s.body}>{menu}</T>}
    {!!warning && <T style={s.alert}>{warning.trim()}</T>}
    <View style={s.row}>
      <Btn small label="Close" onPress={()=>{set([]);expand(false);}} />
      <Btn small label="Undo" disabled={!picked.length} onPress={()=>set(picked.slice(0,-1))} />
      <Btn primary small label="Review meal" disabled={!valid} onPress={()=>ask(
        force?'Serve a meal while full?':'Serve this meal?', 'Use '+menu+' from inventory.'+warning,
        force?'forcemeal':'meal',arg,slot)} />
    </View>
  </>;
}

export default function Trainer({bird:b,now,busy,send}:Props) {
  const guard = detail(b,'guard'), account = detail(b,'account'), q = detail(b,'quest');
  const social = detail(b,'care'), chick = detail(b,'chick'), progress = detail(b,'progress');
  const [tab, choose] = useState(b.stage===7 || guard.b ? 'records' : 'trainer');
  const [confirm, review] = useState<Review>();
  const [counter, changeCounter] = useState('dates');
  const [city, move] = useState(1);
  const [naming, openName] = useState(false);
  const ask:Ask = (title,note,action,arg=0,slot=0,last=guard.a,final=false) =>
    review({title,note,order:care(action,arg,slot,last),view:guard.a,final});
  const due = !guard.b && b.stage>0 && b.stage<7 && untilReport(b,now)<=0;
  const careOpen = !due && !guard.b && !away(b) && b.stage>0 && b.stage<7;
  const awake = !sleeping(b);
  const canFeed = careOpen && b.stage>=2 && awake && b.hunger<224;
  const options = extras(b,'vcs').map(v=>({slot:v.a,name:(v.label || 'Retired bird')+' · VCS #'+v.a}));
  if (careOpen && b.stage>=4) options.unshift({slot:0,name:birdName(b)});
  const mount = extras(b,'mount')[0];
  const expired = confirm && (confirm.view !== guard.a || (confirm.order.action === 'buy' &&
    !stockFor(b).some(x=>x.a===confirm.order.arg && x.b===Math.floor(confirm.order.slot/100) && x.max>=confirm.order.slot%100)));
  const close = () => {review(undefined); openName(false);};
  if (confirm) return <Win title="" bodyStyle={s.pad}>
    <View style={s.row}>
      {confirm.order.action === 'buy' && <SupplyIcon id={confirm.order.arg} size={40} />}
      <T style={[s.head,s.flex]}>{confirm.title}</T>
    </View>
    <T style={s.body}>{confirm.note}</T>
    <T style={s.muted}>{b.name}  ·  {gil(account.a)}  ·  {account.b} free {account.b===1?'slot':'slots'}</T>
    {expired && <T style={s.alert}>The stable changed. Review the latest details before confirming.</T>}
    <View style={s.row}>
      <Btn label="Cancel" onPress={()=>review(undefined)} />
      <Btn wrap primary style={s.flex} disabled={busy || expired} label={confirm.final ? 'End raising permanently' :
          confirm.order.action === 'buy' ? 'Confirm purchase' : 'Confirm'}
        onPress={()=>{close(); send(confirm.order);}} />
    </View>
  </Win>;
  return <Win title="" bodyStyle={s.pad}>
    <Seg items={tabs} value={tab} onChange={v=>{choose(v); openName(false);}} />
    <View style={s.wallet}>
      <T style={s.price}>{gil(account.a)}</T>
      <T style={s.muted}>{account.b} free {account.b===1?'slot':'slots'}  ·  {account.c} raised</T>
    </View>
    {busy && <T style={s.muted}>Wait for the game to sync before confirming another request.</T>}
    {tab==='trainer' && <>
      {!b.stage ? <>
        <T style={s.head}>Choose a stable</T>
        <View style={s.row}>{LOCATIONS.slice(1).map((town,i)=><Btn small key={town} active={city===i+1}
          label={town} onPress={()=>move(i+1)} />)}</View>
        <T style={s.body}>{cities[city-1]} · {LOCATIONS[city]}</T>
        {extras(b,'egg').length ? extras(b,'egg').map(x=><Btn key={x.b} label={x.label+' · #'+x.b} disabled={!!guard.b}
          onPress={()=>ask('Begin raising in '+LOCATIONS[city]+'?', 'Give '+x.label+' from inventory slot '+x.b+' to '+cities[city-1]+'. This consumes the egg and starts day one.', 'egg', x.b,city)} />)
          : <T style={s.muted}>No egg in inventory. If you have a pending egg with Finbarr, open Breeding.</T>}
      </> : !careOpen ? <T style={s.body}>{guard.b || b.stage===7 ? 'Open Records to finish retirement.' :
        due ? 'Collect your report before the next trainer visit.' : 'Your chocobo is away.'}</T> : <>
        {b.stage>=2 && !guard.c && (naming ? <><Naming ask={ask}/><Btn small label="Close names" onPress={close}/></>
          : <Btn primary label="Name your chocobo" onPress={()=>openName(true)} />)}
        {!!(q.c & 32) && <Btn label="Return white handkerchief" onPress={()=>ask('Return the white handkerchief?',
          'The trainer will use it for your chick. Check the next report.', 'white')} />}
        {b.stage>=3 && awake && <>
          <T style={s.head}>Story time · 11–14 energy</T>
          <T style={s.muted}>Learning an ability or gaining inspiration can use up the story. Find more on walks and by competing.</T>
          <Btn label="Chitchat" onPress={()=>ask('Chat with your chocobo?', 'Spend energy without using a story.', 'story')} />
          {stories.map((word,i)=>(social.a & (1<<(i+4)))!==0 && <Btn key={word} label={word+' · '+ABILITIES[i+1]} wrap
            onPress={()=>ask('Tell the '+word+' story?', 'Spend energy for a chance at '+ABILITIES[i+1]+'. The story may be consumed.', 'story',i+4)} />)}
          <T style={s.head}>Rivals · {social.c} wins</T>
          {social.b ? <Btn label="Compete · 27–34 energy" onPress={()=>ask('Race your rivals?', 'Spend energy to compete. Your bird can win or lose.', 'compete')} /> :
            <T style={s.muted}>Meet rivals on walks to unlock competition.</T>}
        </>}
        {b.stage>=2 ? <Btn label="Scold · 16–20 energy" onPress={()=>ask('Scold '+birdName(b)+'?',
          'Scolding spends energy, can wake your bird and may lower affection.', 'scold')} /> :
          <T style={s.muted}>Name your chick after it hatches. Stories and races open in adolescence.</T>}
        {b.stage>=2 && awake && <Meal key={guard.a} bird={b} ask={ask} />}
        {careOpen && b.stage>=2 && b.hunger>=224 && <>
          <T style={s.head}>Feed while full</T>
          <T style={s.muted}>No energy gain. Your chocobo may develop a stomachache at the next report.</T>
          {[...b.foods,...extras(b,'risk').map(x=>({name:x.label,id:x.a,count:x.b}))].filter(x=>awake || x.id===2197).map(x=>
            <Btn key={x.id} wrap label={'Review '+x.name+' ×'+x.count} onPress={()=>ask('Feed one '+x.name+' while full?',
              'This consumes one item, gives no energy and risks a stomachache.'+(x.id===2204?' It also rerolls a gene and can lower a stat.':
                [2568,2569].includes(x.id)?' It may also permanently erase a learned ability.':''), 'force',x.id)} />)}
        </>}
        {canFeed && extras(b,'risk').length>0 && <>
          <T style={s.head}>Special foods</T>
          {extras(b,'risk').map(x=><Btn key={x.a} label={x.label+' ×'+x.b} onPress={()=>ask('Feed one '+x.label+'?',
            x.a===2204 ? 'This consumes a worm, rerolls a gene and can lower a stat.' :
              'This consumes the food and may permanently erase a random learned ability.', 'special',x.a)} />)}
        </>}
      </>}
      {!!chick.a && !chick.c && <>
        <T style={s.head}>Lost chick · {LOCATIONS[chick.a]}</T>
        <T style={s.body}>{chick.b} clues{chick.label ? ' · Name starts with '+chick.label : ''}. You have one guess. Check the in-game clerk for any additional clues.</T>
        {extras(b,'owner').map(x=><Btn key={x.a} disabled={!careOpen} label={x.label}
          onPress={()=>ask('Ask '+x.label+'?', 'One guess ends the search, even if it is wrong.', 'owner',x.a,x.b)} />)}
      </>}
      {!!chick.c && <Btn label={chick.c===1 ? 'Chick reunited · Finish' : 'Chick returned to trainer · Finish'}
        onPress={()=>ask('Close the lost chick search?', 'This acknowledges the trainer’s result.', 'finish')} />}
    </>}
    {tab==='breed' && <>
      <Seg value={counter} onChange={changeCounter} items={[
        {id:'dates',label:'Honeymoons'}, {id:'supply',label:'Food & care'},
      ]} />
      {counter==='supply' ? <Supplies bird={b} ask={ask}/> : <Breeding bird={b} ask={ask} />}
    </>}
    {tab==='whistle' && <>
      <T style={s.head}>Chocobo Whistle</T><T style={s.body}>{quests[q.a]}</T>
      {!!q.b && <T style={s.muted}>White handkerchief · {handkerchief[q.b]}</T>}
      {(q.a===1 || q.a===3) && <Btn primary label={q.a===1?'Talk to Hantileon':'Return the handkerchief'}
        onPress={()=>ask('Visit Hantileon?', q.a===1?'Start the search on walks.':'Complete the search and request your whistle.', 'quest',q.a)} />}
      {!!(q.c&1) && <Btn label="Collect whistle" disabled={!account.b} onPress={()=>ask('Collect the whistle?', 'Use one free inventory slot.', 'receive')} />}
      {!!(q.c&2) && <Btn label="Replace whistle · 20,000 gil" disabled={!account.b || account.a<20000}
        onPress={()=>ask('Replace the lost whistle?', 'Spend 20,000 gil for a replacement.', 'replace')} />}
      {extras(b,'whistle').map(w=><React.Fragment key={w.a}>
        <T style={s.bold}>Whistle #{w.a} · {w.b} charges</T>
        {!!w.c && <View style={s.row}><Btn label={'Refill · '+gil(w.c)} disabled={account.a<w.c}
          onPress={()=>ask('Refill whistle #'+w.a+'?', 'Spend '+gil(w.c)+' to restore its charges.', 'refill',w.a)} />
          {!!(q.c&8) && <Btn label="Use coupon" onPress={()=>ask('Refill whistle #'+w.a+'?', 'Use one Whistle Coupon.', 'refill',w.a,1)} />}</View>}
      </React.Fragment>)}
      {!!(q.c&4) && !extras(b,'whistle').length && <T style={s.muted}>Unequip your whistle and put it in inventory to refill it.</T>}
      {mount && <T style={s.bold}>{COLORS[mount.c]} mount · Speed {mount.a} · {mount.b} min</T>}
      {q.a===4 && options.map(o=><Btn key={o.slot} wrap disabled={account.a<250} label={'Register '+o.name+' · 250 gil'}
        onPress={()=>ask('Register '+o.name+'?', 'Spend 250 gil. This replaces any previous registered mount.', 'register',o.slot)} />)}
    </>}
    {tab==='records' && <>
      <T style={s.head}>Chococards</T>
      <T style={s.muted}>Issue a breeding card from a named adult or a retired bird’s VCS card. Keep a free inventory slot.</T>
      {options.map(o=><Btn key={o.slot} wrap disabled={!account.b || account.a<300 || (!o.slot && !guard.c)}
        label={o.name+' · 300 gil'} onPress={()=>ask('Issue a Chococard for '+o.name+'?', 'Spend 300 gil for one breeding card.', 'card',o.slot)} />)}
      {!!progress.c && <T style={s.body}>Care energy discount · {progress.c}%</T>}
      {!!progress.b && <T style={s.body}>Held item #{progress.b} · Watch over your bird to collect it.</T>}
      {!!b.stage && <T style={s.head}>Retirement</T>}
      {guard.b===4 ? <Btn primary label="Finish retirement" onPress={()=>ask('Finish retirement?',
        'Your rewards were delivered. The trainer will finish saving the retirement. No inventory space is needed.', 'collect')} /> :
        guard.b ? <Btn label="Collect retirement items" disabled={!account.b} onPress={()=>ask('Collect retirement items?',
        'The trainer will give you any remaining rewards that fit in inventory.', 'collect')} /> :
        !!b.stage && <>
          <T style={s.muted}>{b.stage>=4?'Retirement ends raising and makes your bird’s retirement items available.':'Ending care before adulthood gives no retirement rewards.'}</T>
          <Btn disabled={due || away(b)} label={b.stage>=4?'Review retirement':'Review ending care'}
            onPress={()=>ask((b.stage>=4?'Retire ':'Give up ')+birdName(b)+'?', 'You cannot resume raising this bird or recover the egg. The trainer clears saved stories, the white handkerchief, any lost chick search and uncollected held items. '+
              (b.stage>=4?'Collect the rewards in your inventory.':'You will receive no retirement items.'),
              b.stage>=4?'retire':'giveup',0,0,guard.a,true)} />
        </>}
      {due && <T style={s.muted}>Collect the daily report first.</T>}
    </>}
  </Win>;
}

const s = StyleSheet.create({
  pad:{padding:12,gap:10},
  flex:{flex:1,minWidth:0},
  icon:{overflow:'hidden',borderRadius:6,backgroundColor:C.boxBg},
  category:{flex:1,minHeight:38,minWidth:0},
  supply:{flexDirection:'row',alignItems:'center',gap:8,padding:7,backgroundColor:C.paneBg,borderRadius:7},
  inventory:{gap:5},
  wallet:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:6,flexWrap:'wrap',
    paddingHorizontal:10,paddingVertical:8,backgroundColor:C.paneBg,borderRadius:7},
  price:{fontFamily:F.bold,color:C.accent,fontSize:15,fontVariant:['tabular-nums']},
  quantity:{justifyContent:'space-between'},
  ticket:{backgroundColor:C.paneBg,borderRadius:8,gap:6,padding:10},
  row:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:7},
  head:{fontFamily:F.bold,color:C.accent,fontSize:17},
  bold:{fontFamily:F.semi,fontSize:15},
  muted:{color:C.dim,fontSize:13,lineHeight:18},
  body:{fontSize:15,lineHeight:21},
  alert:{color:C.err,fontSize:15,lineHeight:21},
});
