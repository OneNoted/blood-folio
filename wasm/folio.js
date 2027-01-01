const encoder = new TextEncoder()
const decoder = new TextDecoder()

export async function loadFolio(source) {
  const response = await source
  const bytes = response instanceof Response ? await response.arrayBuffer() : response
  const {instance} = await WebAssembly.instantiate(bytes,{})
  instance.exports.__wasm_call_ctors?.()
  return new Folio(instance.exports)
}

export class Folio {
  #engine
  #editor

  constructor(engine) {
    this.#engine = engine
    this.#editor = engine.folio_new()
  }

  ask(request) {
    return JSON.parse(decoder.decode(this.#call("folio_ask",encoder.encode(JSON.stringify(request)))))
  }

  open(kind,file) {
    return JSON.parse(decoder.decode(this.#call("folio_open",encoder.encode(kind),file)))
  }

  save(kind,range = "") {
    return this.#call("folio_save",encoder.encode(kind),encoder.encode(range))
  }

  saveLosses() {
    return JSON.parse(decoder.decode(this.#call("folio_save_losses")))
  }

  close() {
    this.#engine.folio_close(this.#editor)
  }

  #call(name,...parts) {
    const size = this.#lend(parts,(...places) => this.#engine[name](this.#editor,...places))
    const reply = new Uint8Array(size<0 ? -size-1 : size)
    this.#lend([reply],(at,length) => {
      this.#engine.folio_reply(this.#editor,at,length)
      reply.set(new Uint8Array(this.#engine.memory.buffer,at,length))
    })
    if (size<0) throw new Error(decoder.decode(reply))
    return reply
  }

  #lend(parts,use) {
    const {memory,blood_alloc,blood_free} = this.#engine
    const held = []
    try {
      for (const part of parts) {
        const size = Math.max(part.length,1)
        const at = blood_alloc(size,16)>>>0
        if (!at) throw new RangeError("Folio is out of memory")
        held.push([at,part.length,size])
        new Uint8Array(memory.buffer,at,part.length).set(part)
      }
      return use(...held.flatMap(([at,length]) => [at,length]))
    } finally {
      for (const [at,,size] of held) blood_free(at,size)
    }
  }
}
