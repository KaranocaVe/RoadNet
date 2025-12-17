import { delay, http, HttpResponse } from 'msw'

const todos = [
  { id: '1', title: 'Scaffold project', completed: true },
  { id: '2', title: 'Set up router / query / store', completed: true },
  { id: '3', title: 'Try MSW mocked API', completed: false },
]

export const handlers = [
  http.get('/api/todos', async () => {
    await delay(300)
    return HttpResponse.json({ todos })
  }),
]
