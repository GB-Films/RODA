// Shared by the Studio editor and the Roda source distribution.
function createRodaChatPlan({project, canView, canEdit, scenes, days, locationOf, emptyDay, refresh, flush}) {
  const applied = new WeakMap();
  function snapshot(target) {
    const active = project();
    if (!active || active.id !== target.id || active.spaceId !== target.spaceId || !canView()) return null;
    const assigned = new Set(days().flatMap(day => day.sceneIds || []));
    const list = scenes().map(scene => ({
      id: scene.id, number: scene.number, slug: scene.slugline || '',
      location: locationOf(scene) || scene.location || '', assigned: assigned.has(scene.id)
    }));
    const pending = list.filter(scene => !scene.assigned);
    return {scenes: list, canWrite: canEdit(), facts: days().length + ' jornadas y ' + list.length
      + ' escenas. ' + pending.length + ' sin programar.'
      + (pending.length ? '\n' + pending.map(s => 'Esc. ' + s.number + ' · ' + s.slug).join('\n') : '')};
  }
  async function apply(target, action) {
    const current = snapshot(target);
    if (!current?.canWrite || action.kind !== 'plan') throw Error('Necesitás permiso para editar el plan de rodaje.');
    const previous = applied.get(action);
    if (previous && previous.every(id => days().some(day => day.id === id))) {
      await flush();
      return;
    }
    if (JSON.stringify(current.scenes) !== action.source) throw Error('Cambió la lista de escenas. Pedí una propuesta actualizada.');
    const remaining = new Set(current.scenes.filter(scene => !scene.assigned).map(scene => scene.id));
    const additions = action.days.map(group => {
      const day = emptyDay();
      day.location = group.location;
      day.callTime = group.callTime;
      group.scenes.forEach((scene, index) => {
        if (!remaining.delete(scene.id)) throw Error('Revisá las escenas de la propuesta.');
        day.sceneIds.push(scene.id);
        day.times[scene.id] = index * group.minutes;
        day.durations[scene.id] = group.minutes;
      });
      return day;
    });
    if (!additions.length || remaining.size) throw Error('Faltan escenas en la propuesta.');
    days().push(...additions);
    applied.set(action, additions.map(day => day.id));
    refresh(additions[0].id);
    await flush();
  }
  return {app:'roda', snapshot, apply};
}
if (typeof module !== 'undefined' && module.exports) module.exports = createRodaChatPlan;
