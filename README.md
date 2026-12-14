# GitReports - Gerador de Relatórios de Auditoria

Relatórios de auditoria do Selo de Usabilidade e Acessibilidade gerados automaticamente a partir das issues do GitHub.

## Visão Geral

O GitReports é uma ferramenta que gera automaticamente relatórios de auditoria para o "Selo de Usabilidade e Acessibilidade" utilizando dados do sistema de rastreamento de issues do GitHub.

## Estrutura do repositório

```
websites/v1/   relatório de sítios Web com ligação para as issues no GitHub
websites/v2/   relatório de sítios Web com as issues integradas (atual)
apps/          relatório de aplicações móveis (baseado em websites/v2)
```

## Versões Disponíveis (sítios Web)

### Versão 1 (v1)
- **Funcionalidade**: Relatório com ligação externa para consulta das issues
- **Visualização**: Botão "Consultar no GitHub" que redireciona o utilizador para ver as issues diretamente no repositório GitHub
- **Vantagem**: Acesso direto ao contexto completo das issues no GitHub
- **Uso**: Ideal para auditores que preferem consultar as issues na plataforma original

### Versão 2 (v2) - Actual
- **Funcionalidade**: Relatório com issues integradas diretamente no documento
- **Visualização**: As issues são apresentadas diretamente no relatório, incluindo todo o conteúdo markdown convertido para HTML
- **Vantagens**: 
  - Relatório auto-suficiente sem necessidade de acesso externo
  - Processamento completo de markdown (listas, citações, imagens, código, etc.)
  - Formatação consistente
- **Uso**: Ideal para relatórios finais e documentação formal

## Características Técnicas

- **Tecnologia**: HTML5, CSS3, JavaScript (vanilla)
- **Arquitectura**: Cliente-side, sem servidor
- **Compatibilidade**: Browsers modernos

## Utilização

### Pré-requisitos

**Importante**: Para executar o relatório é necessário ter um ficheiro `config-local.js` na raiz do projecto com as configurações do GitHub:

```javascript
window.APP_CONFIG = {
  GITHUB_TOKEN: 'seu_token_github_aqui',
  GITHUB_OWNER: 'nome_do_utilizador_ou_organizacao'
};
```

### Passos

1. Abrir `websites/v1/reporte.html`, `websites/v2/reporte.html` ou `apps/reporte.html` num browser conforme o tipo de relatório pretendido
2. Seleccionar o repositório da lista
   - A lista mostra apenas repositórios `report_xxx`. Os repositórios de aplicações móveis identificam-se com o topic `app` no GitHub: aparecem só em `apps/reporte.html`; os restantes (sem o topic `app`) aparecem só nos relatórios de sítios Web (`websites/v1` e `websites/v2`).
3. Gerar o relatório pretendido:
   - **Relatório de Auditoria**: Exclui issues marcadas como "OK"
   - **Relatório para Declaração**: Inclui todas as issues (incluindo "OK")

## Relatório para aplicações móveis (`apps/`)

Tem os mesmos capítulos do relatório de sítios Web (v2), com estas diferenças:

- **Uma única checklist**: [10 aspetos críticos de acessibilidade funcional para aplicações móveis](https://selo.usabilidade.gov.pt/requisitos/10aspetosaplicacoesmoveis/) (33 requisitos, de R 1.1 a R 10.1).
- **Sem avaliação automática**: no esquema das aplicações móveis não se usam validadores automáticos.
- **Resultado expresso em nível do Selo** ([requisitos para aplicações móveis](https://selo.usabilidade.gov.pt/requisitos/#t3-2)), calculado sobre os requisitos aplicáveis (os N/A são excluídos):
  - **Bronze**: 50% ou mais da checklist, mas abaixo de 75%;
  - **Prata**: 75% ou mais;
  - **Ouro**: 100% e testes com utilizadores efetuados (issues `testes usabilidade` com estado OK);
  - abaixo de 50%: não passa.
- Se o README indicar o nível da candidatura (`Candidatura:` ou `seal:` com Bronze/Prata/Ouro), a Introdução indica se a aplicação passa nesse nível.

### Etiquetas reconhecidas nas issues

| Etiqueta | Uso |
|---|---|
| `chk10 apps` (também `chk 10 apps`, `chk apps`, `chk10`, `chk 10 web`) | checklist 10 aspetos das aplicações móveis |
| `R X.X` (ex.: `R 5.1`) | requisito da checklist; uma issue só com `R X.X`, sem outra categoria, conta para a checklist |
| `dec a11y` / `declaracao` | capítulo "Declaração de Acessibilidade" |
| `testes usabilidade` / `testes de usabilidade` / `testes com utilizadores` | capítulo "Testes com utilizadores" |
| `outras violações` | subcapítulo "Outras violações" |
| `OK`, `corrigido`, `NOK`, `N/A`, `melhoria` | estado (como nos sítios Web) |

### Metadados opcionais do README do repositório da aplicação

Além dos campos já usados nos sítios Web (`URL`, `Propriedade`, `Candidatura`, `Data de criação`…), o relatório das apps também lê:

```
- App Store: https://apps.apple.com/pt/app/...
- Google Play: https://play.google.com/store/apps/details?id=...
- Plataformas: iOS, Android
```

(ou, no formato YAML, `ios:`, `android:` e `platforms:`).

Os ficheiros gerados chamam-se `relatorio_app_report_XXX.html` e `declaracao_acessibilidade_app_XXX.html`.

## Contabilização das etiquetas (v1, v2 e apps)

- `OK` e `corrigido` contam como **OK** (requisito satisfeito); ambas aparecem a verde e são excluídas do Relatório de Auditoria.
- `melhoria` conta como OK, mas pode melhorar; `N/A` é excluído do cálculo da conformidade; sem estas etiquetas, a issue conta como `NOK`.
- As etiquetas são lidas sem distinguir maiúsculas e ignorando espaços a mais (ex.: ` R 1.3 `, `Corrigido `).

## Processamento de Conteúdo

A versão 2 inclui processamento avançado de:
- Markdown para HTML (headers, listas, citações, código)
- Imagens (tanto markdown quanto HTML)
- Formatação de texto (negrito, itálico, riscado)
- Ligações e referências
- Tabelas e elementos estruturais

---

**Desenvolvido por**: ARTE. I.P. - Núcleo de Experiência e Usabilidade  
**Versão**: 1.0
