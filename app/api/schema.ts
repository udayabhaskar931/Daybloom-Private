import {z} from 'zod'
const id=z.string().regex(/^[\w-]{1,70}$/)
const media = z.string().regex(/^(?:[\da-f-]{36}_[a-f0-9]{32}|lake|cafe|weekend|waves|flowers)$/)
const card=z.object({
  id,space:id,kind:z.enum(['photo','video','entry','note','audio','sticker']),
  title:z.string().max(200),body:z.string().max(60000),day:z.string().regex(/^\d{4}-\d\d-\d\d$/),
  tags:z.array(z.string().max(60)).max(30),favorite:z.boolean(),color:z.string().max(15),
  x:z.number().finite(), y:z.number().finite(),z:z.number().finite(),angle:z.number().min(-360).max(360),
  width:z.number().min(45).max(900),files:z.array(media).max(12),length:z.number().min(0).optional(),
  comments:z.array(z.object({id,body:z.string().max(8000),at:z.string().max(40)})).max(1000),
  links:z.array(id).max(1000),mood:z.string().max(50),trashed:z.boolean().optional(),example:z.boolean().optional(),
  poster:media.optional(),
})
export const patch=z.object({
  revision:z.string().max(50),
  settings:z.object({spaces:z.array(z.object({id,name:z.string().min(1).max(55)})).min(1).max(300),
    theme:z.enum(['sky','dusk','mint','paper']),dots:z.boolean()}),
  updates:z.array(card).max(80),remove:z.array(id).max(80)
})
export const snapshot=z.object({revision:z.string().min(1),settings:patch.shape.settings,items:z.array(card)})
