import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { Bold, Italic, Strikethrough, List, ListOrdered, Quote, Code, Link, ImagePlus, Undo, Redo, Minus } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'

export default function RichTextEditor({ value, onChange, arabic = false }: {
  value: string; onChange: (value: string) => void; arabic?: boolean
}) {
  const [insert, setInsert] = useState<'link' | 'image' | null>(null)
  const [url, setUrl] = useState('')
  const [alt, setAlt] = useState('')
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false } }), Image],
    content: value,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: {
      class: 'article-prose editor-content',
      dir: arabic ? 'rtl' : 'ltr',
      lang: arabic ? 'ar' : 'en',
      role: 'textbox',
      'aria-label': arabic ? 'محتوى المقال' : 'Article content',
      'aria-multiline': 'true',
    } },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  })
  if (!editor) return null
  const tool = (label: string, icon: ReactNode, action: () => void, active = false, disabled = false) => (
    <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled}
      className={active ? 'active' : ''} onClick={action}>{icon}</button>
  )
  return <div className="rich-editor" data-no-translate>
    <div className="editor-toolbar" role="toolbar" aria-label="Text formatting">
      <select aria-label="Paragraph style" value={editor.isActive('heading', { level: 2 }) ? '2' : editor.isActive('heading', { level: 3 }) ? '3' : 'p'}
        onChange={event => event.target.value === 'p'
          ? editor.chain().focus().setParagraph().run()
          : editor.chain().focus().toggleHeading({ level: Number(event.target.value) as 2 | 3 }).run()}>
        <option value="p">{arabic ? 'فقرة' : 'Paragraph'}</option>
        <option value="2">{arabic ? 'عنوان' : 'Heading'}</option>
        <option value="3">{arabic ? 'عنوان فرعي' : 'Subheading'}</option>
      </select>
      {tool('Bold', <Bold />, () => { editor.chain().focus().toggleBold().run() }, editor.isActive('bold'))}
      {tool('Italic', <Italic />, () => { editor.chain().focus().toggleItalic().run() }, editor.isActive('italic'))}
      {tool('Strikethrough', <Strikethrough />, () => { editor.chain().focus().toggleStrike().run() }, editor.isActive('strike'))}
      {tool('Bullet list', <List />, () => { editor.chain().focus().toggleBulletList().run() }, editor.isActive('bulletList'))}
      {tool('Numbered list', <ListOrdered />, () => { editor.chain().focus().toggleOrderedList().run() }, editor.isActive('orderedList'))}
      {tool('Quote', <Quote />, () => { editor.chain().focus().toggleBlockquote().run() }, editor.isActive('blockquote'))}
      {tool('Code block', <Code />, () => { editor.chain().focus().toggleCodeBlock().run() }, editor.isActive('codeBlock'))}
      {tool('Link', <Link />, () => { setUrl(editor.getAttributes('link').href || ''); setInsert('link') }, editor.isActive('link'))}
      {tool('Insert image URL', <ImagePlus />, () => { setUrl(''); setAlt(''); setInsert('image') })}
      {tool('Divider', <Minus />, () => { editor.chain().focus().setHorizontalRule().run() })}
      {tool('Undo', <Undo />, () => { editor.chain().focus().undo().run() }, false, !editor.can().undo())}
      {tool('Redo', <Redo />, () => { editor.chain().focus().redo().run() }, false, !editor.can().redo())}
    </div>
    {insert && <div className="insert-panel" onKeyDown={event => {
      if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT') event.preventDefault()
    }}>
      <label>{insert === 'image' ? 'Image URL (https://)' : 'Link URL (https://)'}
        <input type="url" value={url} onChange={event => setUrl(event.target.value)} autoFocus placeholder="https://" />
      </label>
      {insert === 'image' && <label>Image description<input value={alt} onChange={event => setAlt(event.target.value)} /></label>}
      <button type="button" className="btn btn-primary btn-small" disabled={!/^https?:\/\/\S+$/i.test(url)} onClick={() => {
        if (insert === 'image') editor.chain().focus().setImage({ src: url, alt }).run()
        else editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
        setInsert(null)
      }}>Insert</button>
      {insert === 'link' && <button type="button" className="text-btn" onClick={() => { editor.chain().focus().unsetLink().run(); setInsert(null) }}>Remove link</button>}
      <button type="button" className="text-btn" onClick={() => setInsert(null)}>Cancel</button>
    </div>}
    <EditorContent editor={editor} />
    <div className="editor-hint">{arabic ? 'اكتب أفكارك، ثم استخدم شريط الأدوات لتنسيقها.' : 'Start writing. Select text to format it, or paste from your notes.'}</div>
  </div>
}
