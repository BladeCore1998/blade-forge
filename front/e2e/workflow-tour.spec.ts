import { expect, test, type Page } from '@playwright/test'

const url = '/tools/workflow'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const coach = (page: Page) => page.getByRole('region', { name: '交互引导' })
const tip = (page: Page, name: string) => coach(page).getByRole('button', { name, exact: true })

// 高亮框必须落在实际控件上，窄屏提示也不能盖住操作区。
async function current(page: Page, step: string) {
  await expect(page.locator('.wf')).toHaveAttribute('data-tour', step)
  const control = page.locator('[data-spotlight]')
  await expect(control).toBeInViewport()
  await expect.poll(() => page.evaluate(() => {
    const rect = (name: string) => document.querySelector(name)!.getBoundingClientRect()
    const frame = rect('.wf-coach-frame')
    const card = rect('.wf-coach-card')
    const area = document.querySelector('[data-spotlight]')!
    const target = (area.closest('.wf-receipt') ?? area).getBoundingClientRect()
    return frame.left <= target.left && frame.top <= target.top && frame.right >= target.right &&
      frame.bottom >= target.bottom && card.left >= 0 && card.right <= innerWidth && card.top >= 0 &&
      card.bottom <= innerHeight && (card.right <= frame.left || card.left >= frame.right ||
        card.top >= frame.bottom || card.bottom <= frame.top)
  })).toBe(true)
  return control
}

async function start(page: Page, scene?: string) {
  await button(page, '配置帮助').press('Enter')
  if (scene) {
    const choices = page.getByRole('group', { name: '选择实操场景' })
    await expect(choices.getByRole('button')).toHaveCount(5)
    await choices.getByRole('button', { name: scene }).click()
    await expect(choices.getByRole('button', { name: scene })).toHaveAttribute('aria-pressed', 'true')
  }
  await button(page, '开始交互引导').press('Enter')
  await expect(page.locator('.wf-node')).toHaveCount(1)
  await (await current(page, 'trigger')).press('Enter')
  await current(page, 'subject')
}

async function configure(page: Page) {
  await start(page)
  await expect(tip(page, '下一步')).toBeDisabled()
  await tip(page, '填入示例').click()
  await tip(page, '下一步').click()
  await (await current(page, 'addApproval')).click()
  await (await current(page, 'approval')).click()
  const reviewer = await current(page, 'reviewer')
  await reviewer.selectOption('乔砚秋')
  await expect(tip(page, '下一步')).toBeDisabled()
  await reviewer.selectOption('裴照川')
  await tip(page, '上一步').click()
  await (await current(page, 'subject')).fill('培训资料交付')
  await page.keyboard.press('Enter')
  await expect(await current(page, 'reviewer')).toHaveValue('裴照川')
  await tip(page, '下一步').click()
  await (await current(page, 'addMessage')).click()
  await (await current(page, 'message')).click()
  await (await current(page, 'directory')).click()
  await (await current(page, 'actor')).click()
  await current(page, 'body')
  await expect(tip(page, '下一步')).toBeDisabled()
  await tip(page, '填入示例').click()
  await tip(page, '下一步').click()
  await expect(page.locator('.wf-node')).toHaveCount(3)
  await (await current(page, 'run')).click()
}

async function read(page: Page) {
  await (await current(page, 'delivery')).click()
  const mark = await current(page, 'read')
  await expect(page.locator('.wf-receipt')).toContainText('「培训资料交付」审批已通过')
  await expect(mark).toHaveText('标为已读')
  await mark.click()
  await current(page, 'done')
  await expect(page.locator('.wf-receipt')).toContainText('乔砚秋 · 已读')
}

test('引导可回退和退出，恢复原草稿、角色与节点，屏蔽无关操作', async ({ page }) => {
  await page.route('**/api/v1/workflow/**', route => route.fulfill({ status: 503 }))
  await page.goto(url)
  await expect(page.getByRole('alert')).toBeVisible()
  const viewer = page.locator('.wf-toolbar').getByLabel('切换角色')
  await viewer.selectOption('design')
  await button(page, '需求分派与通知').click()
  await page.getByLabel('工作流名称').fill('设计师的草稿')
  await page.getByLabel('工作流名称').press('Enter')
  await start(page)
  await page.locator('.wf-templates').dispatchEvent('click')
  await expect(page.getByRole('dialog', { name: '模板库' })).toHaveCount(0)
  await (await current(page, 'subject')).fill('例会')
  await page.keyboard.press('Enter')
  await (await current(page, 'addApproval')).click()
  await current(page, 'approval')
  await tip(page, '上一步').click()
  await current(page, 'addApproval')
  await tip(page, '上一步').click()
  await expect(await current(page, 'subject')).toHaveValue('例会')
  await page.keyboard.press('Escape')
  await expect(coach(page)).toHaveCount(0)
  await expect(button(page, '设计师的草稿')).toBeVisible()
  await expect(viewer).toHaveValue('design')
  await expect(page.locator('.wf-node[aria-pressed="true"]')).toContainText('发送消息')
  await expect(button(page, '配置帮助')).toBeFocused()
})

test('离线也能从空白画布完成审批、收到消息并保留配置，练习不提交', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 })
  const posts: (string | null)[] = []
  await page.route('**/api/v1/workflow/**', route => {
    posts.push(route.request().postData())
    return route.fulfill({ status: 503 })
  })
  await page.goto(url)
  await expect(page.getByRole('alert')).toBeVisible()
  await button(page, '切换到明亮主题').click()
  await configure(page)
  await (await current(page, 'handoff')).click()
  const approve = await current(page, 'approve')
  await expect(page.getByRole('article')).not.toContainText('发送消息')
  await approve.press('Enter')
  await read(page)
  await tip(page, '保留此流程').click()
  await expect(button(page, '申请审批与通知')).toBeVisible()
  await expect(page.locator('.wf-node')).toHaveCount(3)
  expect(posts).toEqual([null])
})

// 桌面联调保存与回执，窄屏验证断线后四个场景也能独立完成。
async function lesson(page: Page, title: string, mobile: boolean) {
  const save = !mobile && process.env.E2E_API === '1'
  if (!save) await page.route('**/api/v1/workflow/**', route => route.fulfill({ status: 503 }))
  if (mobile) await page.setViewportSize({ width: 360, height: 740 })
  await page.goto(url)
  await expect(save ? button(page, '收件箱') : page.getByRole('alert')).toBeVisible()
  if (mobile) await button(page, '切换到明亮主题').click()
  await start(page, title)
  const click = async (step: string) => (await current(page, step)).click()
  const next = () => tip(page, '下一步').click()
  async function example(step: string) {
    await current(page, step)
    await tip(page, '填入示例').click()
    await next()
  }
  async function notification(other = false) {
    for (const id of other ? ['addOther', 'otherMessage', 'otherDirectory', 'otherActor'] :
      ['addMessage', 'message', 'directory', 'actor']) await click(id)
    await example(other ? 'otherBody' : 'body')
  }
  async function run() {
    await click('run')
    if (save) {
      await current(page, 'save')
      await button(page, '保存并运行').click()
    }
  }
  async function reviewer() {
    await click('addApproval')
    await click('approval')
    await (await current(page, 'reviewer')).selectOption('裴照川')
    await next()
  }
  async function verifyReceipt(text: string) {
    await click('delivery')
    await current(page, 'read')
    await expect(page.locator('.wf-receipt')).toContainText(text)
    await click('read')
    await current(page, 'done')
    await expect(page.locator('.wf-receipt')).toContainText('乔砚秋 · 已读')
  }
  await example('subject')
  return { click, next, example, notification, run, reviewer, verifyReceipt }
}

test('条件分支配置两条消息，比较后只向命中路径投递一次', async ({ page, isMobile }) => {
  const { click, next, notification, run, verifyReceipt } = await lesson(page, '条件分支', isMobile)
  await click('addBranch')
  await click('branch')
  const condition = await current(page, 'condition')
  await condition.selectOption('中')
  await expect(tip(page, '下一步')).toBeDisabled()
  await condition.selectOption('高')
  await next()
  await notification()
  await notification(true)
  await click('compare')
  const options = await current(page, 'choosePath')
  await options.getByRole('button', { name: /高优先级/ }).click()
  await expect(coach(page)).toContainText('紧急提醒')
  if (isMobile) {
    await tip(page, '上一步').click()
    await options.getByRole('button', { name: /低优先级/ }).click()
    await expect(coach(page)).toContainText('按计划排期')
  }
  await run()
  await current(page, 'delivery')
  await expect(page.locator('.wf-results')).toContainText('消息 1 条')
  await expect(page.locator('.wf-results')).not.toContainText(isMobile ? '紧急提醒' : '按计划排期')
  await verifyReceipt(isMobile ? '按计划排期' : '紧急提醒')
  await expect(coach(page)).toContainText(isMobile ? '其他情况' : '满足条件')
  await tip(page, '换个场景').click()
  await expect(page.getByRole('dialog')).toContainText('本次已完成 1 / 5')
  await button(page, '开始交互引导').click()
  await current(page, 'trigger')
  await expect(page.locator('.wf-node')).toHaveCount(1)
})

test('多级审批指定不同人员，两次通过之后才发出通知', async ({ page, isMobile }) => {
  const { click, next, reviewer, notification, run, verifyReceipt } = await lesson(page, '多级审批', isMobile)
  await reviewer()
  await click('addSecond')
  await click('second')
  const second = await current(page, 'secondReviewer')
  await second.selectOption('裴照川')
  await expect(tip(page, '下一步')).toBeDisabled()
  await second.selectOption('唐见微')
  await next()
  await notification()
  await run()
  await click('handoff')
  await click('approve')
  await current(page, 'switchReviewer')
  await expect(page.getByRole('article')).toContainText('等待 唐见微 审批')
  await expect(page.getByRole('article')).not.toContainText('发送消息')
  await click('switchReviewer')
  await click('finalApprove')
  await verifyReceipt('初审和复核均已通过')
  await expect(coach(page)).toContainText('裴照川初审、唐见微复核')
})

test('转交审批要求接手人切换身份，确认后原审批人失去处理权', async ({ page, isMobile }) => {
  const { click, next, reviewer, notification, run, verifyReceipt } = await lesson(page, '转交审批', isMobile)
  await reviewer()
  await notification()
  await run()
  await click('handoff')
  await click('transfer')
  const target = await current(page, 'transferTo')
  await target.selectOption('product')
  await expect(tip(page, '下一步')).toBeDisabled()
  await target.selectOption('design')
  await next()
  await tip(page, '上一步').click()
  await target.selectOption('qa')
  await next()
  await click('confirmTransfer')
  await current(page, 'switchReviewer')
  await expect(page.getByRole('article')).toContainText('裴照川 转交给 唐见微')
  await expect(button(page, '通过')).toHaveCount(0)
  await click('switchReviewer')
  await click('finalApprove')
  await verifyReceipt('审批已通过')
  await expect(coach(page)).toContainText('接手人已通过')
})

test('创建待办并指定时限，经任务中心切换执行人办结', async ({ page, isMobile }) => {
  const { click, next, example, run } = await lesson(page, '创建待办', isMobile)
  await click('addTodo')
  await click('todo')
  await click('todoDirectory')
  const options = await current(page, 'assignee')
  await expect(options).not.toContainText('乔砚秋')
  await options.getByRole('button', { name: /闻叙白/ }).click()
  await example('todoTitle')
  const hours = await current(page, 'deadline')
  await expect(tip(page, '下一步')).toBeDisabled()
  await hours.selectOption('4')
  await next()
  await example('notes')
  await run()
  await click('delivery')
  await current(page, 'completeTodo')
  await expect(page.getByRole('dialog', { name: '任务中心' }).getByLabel('切换角色')).toHaveValue('design')
  await expect(page.locator('.wf-receipt')).toContainText('截止于')
  await click('completeTodo')
  await current(page, 'done')
  await expect(page.locator('.wf-receipt')).toContainText('已完成')
  await tip(page, '保留此流程').click()
  await expect(button(page, '交付检查待办')).toBeVisible()
  await expect(page.locator('.wf-toolbar').getByLabel('切换角色')).toHaveValue('product')
})

if (process.env.E2E_API === '1') {
  test('引导中保存运行，审批失败不推进，成功后查看消息，返回原画布可刷新核对记录', async ({ page }) => {
    await page.goto(url)
    await expect(button(page, '收件箱')).toBeVisible()
    await configure(page)
    await current(page, 'save')
    await button(page, '保存并运行').click()
    const handoff = await current(page, 'handoff')
    await expect(handoff).toContainText('以裴照川身份审批')
    await expect(page.locator('.wf-results')).toContainText('消息 0 条')
    await handoff.click()
    const approve = await current(page, 'approve')
    await page.route('**/api/v1/workflow/decisions', route => route.fulfill({ status: 503 }), { times: 1 })
    await approve.click()
    await expect(coach(page).getByRole('alert')).toBeVisible()
    await (await current(page, 'approve')).click()
    await read(page)
    await tip(page, '回到原画布').click()
    await expect(button(page, '需求分派与通知')).toBeVisible()
    await expect(page.locator('.wf-toolbar').getByLabel('切换角色')).toHaveValue('product')
    await page.reload()
    await expect(button(page, '申请审批与通知')).toBeVisible()
    await button(page, '收件箱').click()
    await expect(page.getByRole('article')).toContainText('培训资料交付')
    await expect(page.getByRole('article')).toContainText('乔砚秋 · 已读')
  })
}
