export default function FloatingField({ id, label, textarea, ...props }) {
  const Tag = textarea ? 'textarea' : 'input'
  return (
    <div className="relative">
      <Tag id={id} name={id} placeholder=" " rows={textarea ? 5 : undefined} {...props}
        className="peer w-full bg-transparent border-0 border-b border-gray-300 pt-6 pb-2 text-base outline-none transition-colors focus:border-black resize-none" />
      <label htmlFor={id}
        className="absolute left-0 top-6 text-gray-500 text-base pointer-events-none origin-left transition-all duration-200
          peer-focus:-translate-y-5 peer-focus:scale-75 peer-focus:text-accent-dark
          peer-[:not(:placeholder-shown)]:-translate-y-5 peer-[:not(:placeholder-shown)]:scale-75">
        {label}
      </label>
      <span className="absolute left-0 bottom-0 h-[2px] w-full bg-accent scale-x-0 origin-left transition-transform duration-500 peer-focus:scale-x-100" />
    </div>
  )
}
