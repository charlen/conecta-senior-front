import { describe, it, expect } from 'vitest'
import { afterLoginPath, homePathFor, isProtectedPath, redirectFor, roleFromToken } from './roles'

const jwt = (payload: object) => `x.${btoa(JSON.stringify(payload)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.sig`

describe('roles', () => {
  it('lê o papel do token', () => {
    expect(roleFromToken(jwt({ role: 'company' }))).toBe('company')
    expect(roleFromToken(jwt({}))).toBeNull()
    expect(roleFromToken('lixo')).toBeNull()
    expect(roleFromToken(null)).toBeNull()
  })
  it('destino padrão por papel', () => {
    expect(homePathFor('company')).toBe('/empresa/painel')
    expect(homePathFor('candidate')).toBe('/vagas')
    expect(homePathFor(null)).toBe('/vagas')
  })
  it('empresa não acessa telas de candidato', () => {
    expect(redirectFor('/vagas', 'company')).toBe('/empresa/painel')
    expect(redirectFor('/meu-perfil', 'company')).toBe('/empresa/painel')
    expect(redirectFor('/comecar/metodo', 'company')).toBe('/empresa/painel')
    expect(redirectFor('/minhas-vagas', 'company')).toBeNull()
    expect(redirectFor('/vagas/nova', 'company')).toBeNull()
    expect(redirectFor('/vagas/editar/1', 'company')).toBeNull()
    expect(redirectFor('/vagas/1/candidatos', 'company')).toBeNull()
    expect(redirectFor('/minha-empresa', 'company')).toBeNull()
    expect(redirectFor('/empresa/painel', 'company')).toBeNull()
    expect(redirectFor('/empresa/buscar', 'company')).toBeNull()
    expect(redirectFor('/empresa/candidatos/abc', 'company')).toBeNull()
    expect(redirectFor('/empresa/painel', 'candidate')).toBe('/vagas')
  })
  it('candidato não acessa telas de empresa', () => {
    expect(redirectFor('/minhas-vagas', 'candidate')).toBe('/vagas')
    expect(redirectFor('/vagas/nova', 'candidate')).toBe('/vagas')
    expect(redirectFor('/vagas/1/candidatos', 'candidate')).toBe('/vagas')
    expect(redirectFor('/minha-empresa', 'candidate')).toBe('/vagas')
    expect(redirectFor('/vagas', 'candidate')).toBeNull()
    expect(redirectFor('/comecar/passo/2', 'candidate')).toBeNull()
  })
  it('melhorar currículo com IA é tela protegida só do candidato', () => {
    expect(isProtectedPath('/melhorar-curriculo')).toBe(true)
    expect(isProtectedPath('/aprender')).toBe(true)
    expect(redirectFor('/melhorar-curriculo', 'candidate')).toBeNull()
    expect(redirectFor('/melhorar-curriculo', 'company')).toBe('/empresa/painel')
    expect(afterLoginPath('candidate', '/melhorar-curriculo')).toBe('/melhorar-curriculo')
  })
  it('minhas candidaturas é tela protegida só do candidato (CS-1070)', () => {
    expect(isProtectedPath('/minhas-candidaturas')).toBe(true)
    expect(redirectFor('/minhas-candidaturas', 'candidate')).toBeNull()
    expect(redirectFor('/minhas-candidaturas', 'company')).toBe('/empresa/painel')
    expect(afterLoginPath('candidate', '/minhas-candidaturas')).toBe('/minhas-candidaturas')
  })
  it('ajuda é pública (CS-1075)', () => {
    expect(isProtectedPath('/ajuda')).toBe(false)
  })
  it('depois de entrar volta para a voz do onboarding (CS-1029), só para candidato', () => {
    expect(isProtectedPath('/comecar/voz')).toBe(false)
    expect(afterLoginPath('candidate', '/comecar/voz')).toBe('/comecar/voz')
    expect(afterLoginPath('company', '/comecar/voz')).toBe('/empresa/painel')
    expect(afterLoginPath('candidate', '/privacidade')).toBe('/vagas')
  })
  it('painel /admin só para administrador (CS-1053)', () => {
    expect(isProtectedPath('/admin')).toBe(true)
    expect(isProtectedPath('/admin/roteiros/3')).toBe(true)
    expect(redirectFor('/admin', 'admin', 'candidate')).toBeNull()
    expect(redirectFor('/admin/ia', 'admin', 'company')).toBeNull()
    expect(redirectFor('/admin', 'candidate')).toBe('/vagas')
    expect(redirectFor('/admin/roteiros', 'company')).toBe('/empresa/painel')
    expect(redirectFor('/administrar', 'candidate')).toBe('/vagas')
    expect(afterLoginPath('admin', '/admin/roteiros/2', 'candidate')).toBe('/admin/roteiros/2')
    expect(afterLoginPath('candidate', '/admin')).toBe('/vagas')
  })

  it('admin usa a área escolhida: candidato ou empresa (CS-1132)', () => {
    // a home do admin é a da área, não mais o painel
    expect(homePathFor('admin', 'candidate')).toBe('/vagas')
    expect(homePathFor('admin', 'company')).toBe('/empresa/painel')
    // na área de candidato: telas de candidato abertas, de empresa levam à home
    expect(redirectFor('/vagas', 'admin', 'candidate')).toBeNull()
    expect(redirectFor('/meu-perfil', 'admin', 'candidate')).toBeNull()
    expect(redirectFor('/minhas-vagas', 'admin', 'candidate')).toBe('/vagas')
    // na área de empresa: o contrário
    expect(redirectFor('/minhas-vagas', 'admin', 'company')).toBeNull()
    expect(redirectFor('/vagas/nova', 'admin', 'company')).toBeNull()
    expect(redirectFor('/meu-perfil', 'admin', 'company')).toBe('/empresa/painel')
    // entrar com sessão leva à home da área
    expect(redirectFor('/entrar', 'admin', 'candidate')).toBe('/vagas')
    expect(afterLoginPath('admin', null, 'company')).toBe('/empresa/painel')
    expect(afterLoginPath('admin', '/meu-perfil', 'candidate')).toBe('/meu-perfil')
  })
  it('telas de entrada levam para a home do papel', () => {
    expect(redirectFor('/entrar', 'company')).toBe('/empresa/painel')
    expect(redirectFor('/', 'candidate')).toBe('/vagas')
  })
  it('busca e perfil de candidatos só para empresa; interesses só para candidato (CS-1073/1074)', () => {
    expect(isProtectedPath('/empresa/buscar')).toBe(true)
    expect(redirectFor('/empresa/buscar', 'company')).toBeNull()
    expect(redirectFor('/empresa/candidatos/abc', 'company')).toBeNull()
    expect(redirectFor('/empresa/buscar', 'candidate')).toBe('/vagas')
    expect(redirectFor('/empresa/candidatos/abc', 'candidate')).toBe('/vagas')
    expect(isProtectedPath('/interesses')).toBe(true)
    expect(redirectFor('/interesses', 'candidate')).toBeNull()
    expect(redirectFor('/interesses', 'company')).toBe('/empresa/painel')
    expect(afterLoginPath('company', '/empresa/candidatos/abc?vaga=1')).toBe('/empresa/candidatos/abc?vaga=1')
  })
})
