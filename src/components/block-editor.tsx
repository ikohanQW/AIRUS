"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { Block, EditableBlock } from "@/lib/site";

type Option = {value:string; label:string};
const labels: Record<Block["type"],string> = {
  hero:"Главный экран",directions:"Направления",intro:"Вступление",principles:"Принципы работы",projects:"Проекты",
  news:"Новости",partners:"Партнёры",heading:"Заголовок",text:"Текст",image:"Изображение",gallery:"Галерея",
  list:"Список",cards:"Карточки",table:"Таблица",button:"Кнопка",faq:"Вопросы и ответы",form:"Форма заявки",
};
const defaults: Record<Block["type"],Block> = {
  hero:{type:"hero",title:"",text:"",image:"/images/hero.webp",buttons:[]},
  directions:{type:"directions"}, intro:{type:"intro",title:"",text:""},principles:{type:"principles",items:[]},
  projects:{type:"projects"},news:{type:"news"},partners:{type:"partners"},heading:{type:"heading",title:""},text:{type:"text",text:""},
  image:{type:"image",image:"",alt:""},gallery:{type:"gallery",items:[]},list:{type:"list",items:[]},cards:{type:"cards",items:[]},
  table:{type:"table",headers:[],rows:[]},button:{type:"button",button:{label:"",href:""}},faq:{type:"faq",items:[]},
  form:{type:"form",variant:"general"},
};
const stock = [
  ["hero","Главная фотография"],["events","Мероприятия"],["tents","Шатры"],["research","Исследования"],["grain","Зерно"],
].map(([value,label])=>({value:"/images/" + value + ".webp",label}));
const lines = (text:string) => text.split(/\r?\n/);
type EditorRow = EditableBlock & { id:string };

function Text({ label,value,onChange,area = false }: { label:string;value:string;onChange:(value:string)=>void;area?:boolean }) {
  return <label>{label}{area ? <textarea value={value} rows={4} onChange={(event)=>onChange(event.target.value)} />
    : <input value={value} onChange={(event)=>onChange(event.target.value)} />}</label>;
}
function Asset({ label,value,media,onChange }: { label:string;value:string;media:Option[];onChange:(value:string)=>void }) {
  return <label>{label}<select value={value} onChange={(event)=>onChange(event.target.value)}><option value="">Не выбрано</option>
    {[...stock,...media].map(({value,label})=><option key={value} value={value}>{label}</option>)}
  </select></label>;
}
function Repeat<T>({ label,items,blank,limit,onChange,render }: {
  label:string;items:T[];blank:T;limit:number;onChange:(values:T[])=>void;render:(item:T,set:(item:T)=>void)=>React.ReactNode;
}) {
  return <div className="block-repeat">
    {items.map((item,index)=><div className="block-item" key={index}>
      {render(item,(changed)=>onChange(items.map((entry,position)=>index===position ? changed : entry)))}
      <button className="button secondary" type="button" onClick={()=>onChange(items.filter((_,position)=>position!==index))}>Удалить строку</button>
    </div>)}
    <button className="button secondary" type="button" disabled={items.length>=limit} onClick={()=>onChange([...items,blank])}><Plus size={16} />{label}</button>
  </div>;
}
function BlockFields({ block,set,media,projects,news }: {block:Block;set:(block:Block)=>void;media:Option[];projects:Option[];news:Option[]}) {
  const heading = block.type !== "button" ? <Text label="Заголовок блока" value={block.title || ""} onChange={(title)=>set({...block,title})} /> : null;
  const buttonFields = (button:{label:string;href:string},update:(btn:{label:string;href:string})=>void) => <>
    <Text label="Текст кнопки" value={button.label} onChange={(label)=>update({...button,label})} />
    <Text label="Адрес кнопки" value={button.href} onChange={(href)=>update({...button,href})} />
  </>;
  let detail: React.ReactNode = null;
  switch (block.type) {
    case "hero":
      detail = <><Text label="Подзаголовок" value={block.text} area onChange={(text)=>set({...block,text})} />
        <Asset label="Фотография" value={block.image} media={media} onChange={(image)=>set({...block,image})} />
        <Repeat label="Добавить кнопку" items={block.buttons} blank={{label:"",href:""}} limit={3} onChange={(buttons)=>set({...block,buttons})} render={buttonFields} /></>;
      break;
    case "intro":
      detail = <><Text label="Текст" value={block.text} area onChange={(text)=>set({...block,text})} />
        {block.button ? <>{buttonFields(block.button,(button)=>set({...block,button}))}<button type="button" className="button secondary" onClick={()=>set({...block,button:undefined})}>Убрать кнопку</button></>
          : <button type="button" className="button secondary" onClick={()=>set({...block,button:{label:"",href:""}})}>Добавить кнопку</button>}</>;
      break;
    case "text": detail = <Text label="Текст" value={block.text} area onChange={(text)=>set({...block,text})} />; break;
    case "image":
      detail = <><Asset label="Изображение" value={block.image} media={media} onChange={(image)=>set({...block,image})} />
        <Text label="Альтернативный текст" value={block.alt} onChange={(alt)=>set({...block,alt})} /></>; break;
    case "gallery":
      detail = <Repeat label="Добавить изображение" items={block.items} blank={{image:"",alt:""}} limit={24} onChange={(items)=>set({...block,items})} render={(item,update)=><>
        <Asset label="Изображение" value={item.image} media={media} onChange={(image)=>update({...item,image})} />
        <Text label="Альтернативный текст" value={item.alt} onChange={(alt)=>update({...item,alt})} /></>} />; break;
    case "list":
    case "principles":
      detail = <><Text label="Один пункт на строку" value={block.items.join("\n")} area onChange={(value)=>set({...block,items:lines(value)})} />
        {block.type === "list" && <label className="consent"><input type="checkbox" checked={!!block.ordered} onChange={(event)=>set({...block,ordered:event.target.checked})} />Нумерованный список</label>}</>; break;
    case "cards":
      detail = <Repeat label="Добавить карточку" items={block.items} blank={{title:"",text:"",image:"",href:""}} limit={24} onChange={(items)=>set({...block,items})} render={(item,update)=><>
        <Text label="Название карточки" value={item.title} onChange={(title)=>update({...item,title})} />
        <Text label="Описание карточки" value={item.text} area onChange={(text)=>update({...item,text})} />
        <Asset label="Изображение" value={item.image || ""} media={media} onChange={(image)=>update({...item,image})} />
        <Text label="Ссылка" value={item.href || ""} onChange={(href)=>update({...item,href})} /></>} />; break;
    case "table":
      detail = <><Text label="Названия столбцов через |" value={block.headers.join("|")} onChange={(value)=>set({...block,headers:value.split("|")})} />
        <Text label="Одна строка на линию, значения через |" value={block.rows.map((row)=>row.join("|")).join("\n")} area onChange={(value)=>set({...block,rows:lines(value).map((line)=>line.split("|"))})} /></>; break;
    case "button": detail = buttonFields(block.button,(button)=>set({...block,button})); break;
    case "faq":
      detail = <Repeat label="Добавить вопрос" items={block.items} blank={{question:"",answer:""}} limit={20} onChange={(items)=>set({...block,items})} render={(item,update)=><>
        <Text label="Вопрос" value={item.question} onChange={(question)=>update({...item,question})} />
        <Text label="Ответ" value={item.answer} area onChange={(answer)=>update({...item,answer})} /></>} />; break;
    case "form":
      detail = <label>Тип формы<select value={block.variant} onChange={(event)=>set({...block,variant:event.target.value as typeof block.variant})}>
        <option value="general">Общая</option><option value="events">Мероприятия</option><option value="tents">Аренда</option>
        <option value="research">Исследования</option><option value="grain">Зерно</option><option value="partners">Сотрудничество</option>
      </select></label>; break;
    case "projects":
    case "news":
      detail = <><label>Выбранные записи<select multiple value={block.ids || []} onChange={(event)=>set({...block,ids:Array.from(event.target.selectedOptions, (option)=>option.value)})}>
        {(block.type==="projects" ? projects : news).map(({value,label})=><option key={value} value={value}>{label}</option>)}
      </select><small>Пустой выбор показывает последние опубликованные записи.</small></label>
      {block.type==="projects" && <label>Количество проектов<input type="number" min={1} max={12} value={block.limit || ""} onChange={(event)=>set({...block,limit:Number(event.target.value) || undefined})} /></label>}</>;
  }
  return <div className="block-fields">{heading}{detail}</div>;
}

export function BlockEditor({ initial,media,projects,news }: {initial:EditableBlock[];media:Option[];projects:Option[];news:Option[]}) {
  const [rows,setRows] = useState<EditorRow[]>(()=>initial.map((row,index)=>({...row,id:String(index)})));
  const [addType,setAddType] = useState<Block["type"]>("text");
  function update(id:string,patch:Partial<EditableBlock>) {
    setRows((current)=>current.map((row)=>row.id === id ? {...row,...patch} : row));
  }
  function move(index:number,offset:number) {
    setRows((current)=>{
      const next = [...current];
      [next[index],next[index+offset]] = [next[index+offset],next[index]];
      return next;
    });
  }
  return <section className="block-editor">
    <h2>Блоки страницы</h2>
    <input type="hidden" name="blocks" value={JSON.stringify(rows.map(({enabled,block})=>({
      enabled,block:((block.type==="list" || block.type==="principles") ? {...block,items:block.items.filter((item)=>item.trim())} : block),
    })))} />
    {rows.map(({id,enabled,block},index)=><div className="editor-row" key={id}>
      <div className="editor-toolbar"><strong>{labels[block.type]}</strong><label className="consent"><input type="checkbox" checked={enabled} onChange={(event)=>update(id,{enabled:event.target.checked})} />Включён</label>
        <button type="button" aria-label="Переместить выше" disabled={index===0} onClick={()=>move(index,-1)}><ArrowUp size={18}/></button>
        <button type="button" aria-label="Переместить ниже" disabled={index===rows.length-1} onClick={()=>move(index,1)}><ArrowDown size={18}/></button>
        <button type="button" aria-label="Убрать блок" onClick={()=>setRows((current)=>current.filter((item)=>item.id!==id))}><Trash2 size={18}/></button>
      </div>
      <BlockFields block={block} set={(block)=>update(id,{block})} media={media} projects={projects} news={news}/>
    </div>)}
    <div className="add-block"><label>Тип блока<select value={addType} onChange={(event)=>setAddType(event.target.value as Block["type"])}>
      {Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
    </select></label>
      <button className="button secondary" type="button" disabled={rows.length>=55} onClick={()=>setRows((current)=>[...current,{id:crypto.randomUUID(),enabled:true,block:defaults[addType]}])}><Plus size={16} />Добавить блок</button>
    </div>
  </section>;
}
