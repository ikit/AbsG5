import { describe, it, expect } from 'vitest'
import { grenaryUrl, findGrenaryFolder, grenaryCategory } from '../../src/middleware/grenaryHelper'
import { router } from '../../src/router'

const file = { name: 'Noël', type: '.pdf', url: '/files/cloud/x.pdf' }
const sub = { name: 'a b', type: 'folder', content: [file] }
const tree = [
  { name: 'Photos', type: 'folder', content: [] },
  { name: 'Photos 2', type: 'folder', content: [sub] },
]

describe('grenaryHelper', () => {
  it('descend dans les sous-dossiers par nom exact', () => {
    expect(findGrenaryFolder(tree).files).toBe(tree)
    expect(findGrenaryFolder(tree, ['Photos 2']).files).toEqual([sub])
    expect(findGrenaryFolder(tree, ['Photos 2', 'a b']).files).toEqual([file])
  })

  it("s'arrête au dernier dossier connu", () => {
    expect(findGrenaryFolder(tree, ['Photos 2', 'inconnu'])).toEqual({ segments: ['Photos 2'], files: [sub] })
  })

  it('reconnaît les catégories malgré la casse, les accents et le pluriel', () => {
    for (const name of ['Document', 'Documents', 'Image', 'images', 'Vidéos', 'Vidéos'.normalize('NFD'), 'videos']) {
      expect(grenaryCategory(name), name).toMatchObject({ icon: expect.any(String), description: expect.any(String) })
    }
    expect(grenaryCategory('Musique')).toBeNull()
  })
})

describe('routes du grenier', () => {
  it('ouvre les dossiers, y compris avec accents et caractères spéciaux', () => {
    for (const path of [['Documents'], ['Vidéos', 'a b'], ['100% #1 ?', 'c']]) {
      const route = router.resolve({ path: grenaryUrl(path) })
      expect(route.matched.at(-1).path).toBe('/gtheque/grenier/:path(.*)*')
      expect(route.params.path).toEqual(path)
    }
  })

  it('laisse la racine et le forum sur leurs propres routes', () => {
    for (const path of ['/gtheque/grenier', '/gtheque/grenier/forum', '/gtheque/grenier/forum/tbz']) {
      expect(router.resolve(path).matched.at(-1).path).toBe(path)
    }
  })
})
