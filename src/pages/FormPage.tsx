import { zodResolver } from '@hookform/resolvers/zod'
import { Helmet } from 'react-helmet-async'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { z } from 'zod'

const schema = z.object({
  email: z.string().email('请输入有效邮箱'),
  age: z.number().int().min(1, '年龄必须大于 0').max(120, '年龄必须小于等于 120'),
})

type FormValues = z.infer<typeof schema>

export function FormPage() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', age: 18 },
  })

  const onSubmit = async (values: FormValues) => {
    await new Promise((r) => setTimeout(r, 300))
    toast.success(`Submitted: ${values.email}, ${values.age}`)
    reset(values)
  }

  return (
    <>
      <Helmet>
        <title>Form · React Playground</title>
      </Helmet>

      <div className="mx-auto max-w-xl space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold">React Hook Form + Zod</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">带校验、错误提示、提交状态。</p>
        </header>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4 rounded-lg border border-slate-200 p-6 dark:border-slate-800"
        >
          <div className="space-y-1">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <input
              {...register('email')}
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="w-full rounded border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-400 dark:border-slate-800 dark:bg-slate-950"
            />
            {errors.email && (
              <p className="text-sm text-red-600 dark:text-red-400">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="age" className="text-sm font-medium">
              Age
            </label>
            <input
              {...register('age', { valueAsNumber: true })}
              id="age"
              type="number"
              min={1}
              max={120}
              className="w-full rounded border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-400 dark:border-slate-800 dark:bg-slate-950"
            />
            {errors.age && (
              <p className="text-sm text-red-600 dark:text-red-400">{errors.age.message}</p>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              {isSubmitting ? 'Submitting…' : 'Submit'}
            </button>
            <button
              type="button"
              onClick={() => reset()}
              className="rounded border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              Reset
            </button>
          </div>
        </form>
      </div>
    </>
  )
}
