import { Controller } from '../packages/core/src/Controller'
import { dragAction, registerAction, wheelAction } from '../packages/core/src/actions'

registerAction(dragAction)
registerAction(wheelAction)

describe('preventScroll', () => {
  const delay = 250
  let controller: Controller
  let handler: jest.Mock
  let wheel: jest.Mock
  let bind: any
  const target = {
    setPointerCapture: jest.fn(),
    hasPointerCapture: () => false
  }

  function pointer(type: string, pointerId: number, timeStamp: number, buttons = 1) {
    return {
      type,
      pointerId,
      pointerType: 'touch',
      timeStamp,
      buttons,
      target,
      currentTarget: target,
      clientX: 0,
      clientY: 0
    }
  }

  beforeEach(() => {
    jest.useFakeTimers()
    handler = jest.fn()
    wheel = jest.fn()
    const handlers = {
      drag: (state: any) => handler({ active: state.active, first: state.first, last: state.last }),
      wheel: (state: any) => wheel({ active: state.active, last: state.last })
    }
    controller = new Controller(handlers)
    controller.applyHandlers(handlers)
    controller.applyConfig({ drag: { preventScroll: delay }, wheel: {} })
    bind = controller.bind()
  })

  afterEach(() => {
    controller.clean()
    jest.useRealTimers()
  })

  test.each(['onPointerUp', 'onPointerCancel'])('cancels the pending drag on %s', (end) => {
    bind.onPointerDown(pointer('pointerdown', 1, 0))
    expect(handler).not.toHaveBeenCalled()
    bind[end](pointer(end === 'onPointerUp' ? 'pointerup' : 'pointercancel', 1, 50, 0))
    jest.advanceTimersByTime(delay)

    expect(handler).not.toHaveBeenCalled()
    expect(controller.state.drag!._pointerActive).toBe(false)
    expect(controller.pointerIds.size).toBe(0)

    bind.onPointerDown(pointer('pointerdown', 2, 500))
    jest.advanceTimersByTime(delay)
    bind.onPointerUp(pointer('pointerup', 2, 800, 0))

    expect(handler.mock.calls).toEqual([
      [{ active: true, first: true, last: false }],
      [{ active: false, first: false, last: true }]
    ])
  })

  test('ignores another pointer ending while the drag is pending', () => {
    bind.onPointerDown(pointer('pointerdown', 1, 0))
    bind.onPointerUp(pointer('pointerup', 2, 50, 0))
    jest.advanceTimersByTime(delay)
    bind.onPointerUp(pointer('pointerup', 1, 300, 0))

    expect(handler.mock.calls).toEqual([
      [{ active: true, first: true, last: false }],
      [{ active: false, first: false, last: true }]
    ])
  })

  test('preserves a keyboard drag when a pending touch is released', () => {
    bind.onKeyDown({ type: 'keydown', key: 'ArrowRight', timeStamp: 0, target, currentTarget: target })
    bind.onPointerDown(pointer('pointerdown', 1, 20))
    bind.onPointerUp(pointer('pointerup', 1, 40, 0))
    bind.onKeyUp({ type: 'keyup', key: 'ArrowRight', timeStamp: 60, target, currentTarget: target })
    jest.advanceTimersByTime(delay)

    expect(controller.state.drag!._active).toBe(false)
    expect(handler.mock.calls[handler.mock.calls.length - 1][0].last).toBe(true)
  })

  test('does not cancel a wheel gesture when a pending touch is released', () => {
    bind.onWheel({ type: 'wheel', timeStamp: 0, target, currentTarget: target, deltaX: 0, deltaY: 12, deltaMode: 0 })
    bind.onPointerDown(pointer('pointerdown', 1, 5))
    bind.onPointerUp(pointer('pointerup', 1, 10, 0))
    jest.advanceTimersByTime(delay)

    expect(handler).not.toHaveBeenCalled()
    expect(wheel.mock.calls).toEqual([[{ active: true, last: false }], [{ active: false, last: true }]])
  })
})
