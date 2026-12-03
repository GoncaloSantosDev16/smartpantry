import { defineStore } from 'pinia'
import { db } from '@/db'

// US-14 (SCRUM-42) — Coleções (pastas) de receitas guardadas.
// Usa a tabela `collections` do Dexie, que já existia desde o TS-05 ('++id, &name'),
// por isso não é preciso mudar o esquema da base de dados.
// Cada coleção é { id, name, recipeIds: [ids das receitas], createdAt }:
// uma receita pode estar em várias coleções, e apagar uma coleção não apaga receitas.

export const MAX_NAME_LENGTH = 40

const normalizar = (nome) => String(nome ?? '').trim().toLocaleLowerCase('pt-PT')
const porNome = (a, b) => a.name.localeCompare(b.name, 'pt-PT', { sensitivity: 'base' })

// Carregamento em curso, partilhado por todas as chamadas (mesmo padrão dos outros stores)
let carregamentoEmCurso = null

export const useCollectionsStore = defineStore('collections', {
  state: () => ({
    collections: [], // ordenadas por nome
    loaded: false,
    error: null,
  }),

  getters: {
    /** Coleções em que a receita está. */
    collectionsOf: (state) => (recipeId) =>
      state.collections.filter((c) => c.recipeIds.includes(recipeId)),
  },

  actions: {
    /** Lê as coleções do IndexedDB. Nunca rejeita. */
    async load({ forcar = false } = {}) {
      if (this.loaded && !forcar) return
      if (carregamentoEmCurso) return carregamentoEmCurso

      carregamentoEmCurso = (async () => {
        try {
          const lidas = await db.collections.toArray()
          this.collections = lidas
            .map((c) => ({ ...c, recipeIds: Array.isArray(c.recipeIds) ? c.recipeIds : [] }))
            .sort(porNome)
          this.error = null
        } catch (err) {
          this.collections = []
          this.error = err
          console.error('Não foi possível ler as coleções:', err)
        } finally {
          this.loaded = true
          carregamentoEmCurso = null
        }
      })()

      return carregamentoEmCurso
    },

    /** Valida um nome e devolve-o limpo. Lança erro com a mensagem a mostrar. */
    validateName(nome, { ignorarId } = {}) {
      const limpo = String(nome ?? '').trim()
      if (!limpo) throw new Error('Escreve um nome para a coleção.')
      if (limpo.length > MAX_NAME_LENGTH) {
        throw new Error(`O nome pode ter no máximo ${MAX_NAME_LENGTH} caracteres.`)
      }
      const repetido = this.collections.some(
        (c) => c.id !== ignorarId && normalizar(c.name) === normalizar(limpo),
      )
      if (repetido) throw new Error('Já existe uma coleção com esse nome.')
      return limpo
    },

    /** Cria uma coleção (opcionalmente já com receitas) e devolve-a. */
    async create(nome, { recipeIds = [] } = {}) {
      await this.load()
      const name = this.validateName(nome)
      const registo = { name, recipeIds: [...new Set(recipeIds)], createdAt: new Date().toISOString() }
      const id = await db.collections.add(registo)
      const criada = { ...registo, id }
      this.collections = [...this.collections, criada].sort(porNome)
      return criada
    },

    /** Muda o nome de uma coleção. */
    async rename(id, nome) {
      await this.load()
      const colecao = this.collections.find((c) => c.id === id)
      if (!colecao) throw new Error('A coleção já não existe.')
      const name = this.validateName(nome, { ignorarId: id })
      await db.collections.update(id, { name })
      colecao.name = name
      this.collections.sort(porNome)
      return colecao
    },

    /** Apaga a coleção. As receitas continuam guardadas. */
    async remove(id) {
      await this.load()
      await db.collections.delete(id)
      this.collections = this.collections.filter((c) => c.id !== id)
    },

    /** Junta (true) ou tira (false) uma receita de uma coleção. */
    async setRecipe(collectionId, recipeId, dentro) {
      await this.load()
      const colecao = this.collections.find((c) => c.id === collectionId)
      if (!colecao) throw new Error('A coleção já não existe.')
      const jaEsta = colecao.recipeIds.includes(recipeId)
      if (dentro === jaEsta) return colecao

      const recipeIds = dentro
        ? [...colecao.recipeIds, recipeId]
        : colecao.recipeIds.filter((id) => id !== recipeId)
      await db.collections.update(collectionId, { recipeIds })
      colecao.recipeIds = recipeIds
      return colecao
    },
  },
})
