export const typeDefs = `#graphql
  type User {
    id: ID!
    username: String!
    email: String
    avatar: String
    bio: String
    createdAt: String!
    updatedAt: String!
  }

  type AuthResult {
    token: String!
    user: User!
  }

  type Layer {
    id: ID!
    canvasId: Int!
    name: String!
    zIndex: Int!
    isVisible: Boolean!
    isLocked: Boolean!
    opacity: Float!
    userId: Int!
    user: User!
    createdAt: String!
    updatedAt: String!
  }

  type PixelChange {
    id: ID!
    x: Int!
    y: Int!
    color: String!
    user: User!
    userId: Int!
    canvasId: Int!
    layerId: Int
    layer: Layer
    createdAt: String!
  }

  type Pixel {
    x: Int!
    y: Int!
    color: String!
    lastModifiedBy: User
    lastModifiedAt: String
    layerId: Int
  }

  type Canvas {
    id: ID!
    name: String!
    width: Int!
    height: Int!
    description: String
    isActive: Boolean!
    createdAt: String!
    updatedAt: String!
    layers: [Layer!]!
  }

  type ReferenceArtwork {
    id: ID!
    name: String!
    author: String
    description: String
    width: Int!
    height: Int!
    imageHash: String!
    createdAt: String!
  }

  type PlagiarismMatch {
    artworkId: ID!
    artworkName: String!
    similarity: Float!
    hashDistance: Int!
  }

  type PlagiarismCheckResult {
    isWarning: Boolean!
    maxSimilarity: Float!
    matches: [PlagiarismMatch!]!
    checkedPixels: Int!
  }

  type NftMetadata {
    name: String!
    description: String!
    image: String!
    author: NftAuthor!
    attributes: [NftAttribute!]!
    createdAt: String!
    pixelCount: Int!
    uniqueColors: Int!
  }

  type NftAuthor {
    name: String!
    wallet: String
    bio: String
  }

  type NftAttribute {
    trait_type: String!
    value: String!
  }

  type Query {
    me: User
    getUser(id: ID!): User
    getAllUsers: [User!]!
    
    getCanvas(id: ID!): Canvas
    getActiveCanvas: Canvas
    getAllCanvases: [Canvas!]!
    
    getLayers(canvasId: ID!): [Layer!]!
    getLayer(id: ID!): Layer
    
    getPixel(x: Int!, y: Int!, canvasId: ID!, layerId: ID): Pixel
    getAllPixels(canvasId: ID!, layerIds: [ID!]): [Pixel!]!
    
    getPixelHistory(x: Int!, y: Int!, canvasId: ID!, layerId: ID, limit: Int, offset: Int): [PixelChange!]!
    getUserPixelHistory(userId: ID!, canvasId: ID, layerId: ID, limit: Int, offset: Int): [PixelChange!]!
    getCanvasHistory(canvasId: ID!, layerId: ID, limit: Int, offset: Int): [PixelChange!]!
    
    getOnlineUsers: [User!]!
    
    getReferenceArtworks: [ReferenceArtwork!]!
    checkPlagiarism(canvasId: ID!, layerId: ID, threshold: Float): PlagiarismCheckResult!
    
    exportNftMetadata(canvasId: ID!, authorName: String, authorWallet: String, description: String, layerIds: [ID!]): NftMetadata!
  }

  type Mutation {
    register(username: String!, password: String!, email: String): AuthResult!
    login(username: String!, password: String!): AuthResult!
    logout: Boolean!
    
    updateUser(avatar: String, bio: String): User!
    
    createCanvas(name: String!, width: Int, height: Int, description: String): Canvas!
    activateCanvas(id: ID!): Canvas!
    
    createLayer(canvasId: ID!, name: String!): Layer!
    updateLayer(id: ID!, name: String, isVisible: Boolean, isLocked: Boolean, opacity: Float, zIndex: Int): Layer!
    deleteLayer(id: ID!): Boolean!
    mergeLayers(sourceLayerIds: [ID!]!, targetLayerId: ID!): [PixelChange!]!
    flattenLayer(id: ID!, intoLayerId: ID): Layer!
    
    setPixel(x: Int!, y: Int!, color: String!, canvasId: ID!, layerId: ID): PixelChange!
    setPixelsBatch(pixels: [PixelInput!]!, canvasId: ID!, layerId: ID): [PixelChange!]!
    
    addReferenceArtwork(name: String!, author: String, description: String, width: Int!, height: Int!, pixels: [PixelInput!]!): ReferenceArtwork!
    deleteReferenceArtwork(id: ID!): Boolean!
    
    downloadNftJson(canvasId: ID!, authorName: String, authorWallet: String, description: String, layerIds: [ID!]): String!
  }

  type Subscription {
    pixelUpdated(canvasId: ID, layerId: ID): PixelChange!
    layerUpdated(canvasId: ID): Layer!
    layerDeleted(canvasId: ID): ID!
    userJoined: User!
    userLeft: ID!
  }

  input PixelInput {
    x: Int!
    y: Int!
    color: String!
  }
`;
