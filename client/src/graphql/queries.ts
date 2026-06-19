import { gql } from '@apollo/client';

export const ME_QUERY = gql`
  query Me {
    me {
      id
      username
      avatar
      bio
      createdAt
    }
  }
`;

export const REGISTER_MUTATION = gql`
  mutation Register($username: String!, $password: String!, $email: String) {
    register(username: $username, password: $password, email: $email) {
      token
      user {
        id
        username
        avatar
        bio
        createdAt
      }
    }
  }
`;

export const LOGIN_MUTATION = gql`
  mutation Login($username: String!, $password: String!) {
    login(username: $username, password: $password) {
      token
      user {
        id
        username
        avatar
        bio
        createdAt
      }
    }
  }
`;

export const LOGOUT_MUTATION = gql`
  mutation Logout {
    logout
  }
`;

export const GET_ACTIVE_CANVAS = gql`
  query GetActiveCanvas {
    getActiveCanvas {
      id
      name
      width
      height
      description
      isActive
      layers {
        id
        name
        zIndex
        isVisible
        isLocked
        opacity
        userId
        user {
          id
          username
        }
      }
    }
  }
`;

export const GET_LAYERS = gql`
  query GetLayers($canvasId: ID!) {
    getLayers(canvasId: $canvasId) {
      id
      name
      zIndex
      isVisible
      isLocked
      opacity
      userId
      user {
        id
        username
      }
      createdAt
      updatedAt
    }
  }
`;

export const CREATE_LAYER = gql`
  mutation CreateLayer($canvasId: ID!, $name: String!) {
    createLayer(canvasId: $canvasId, name: $name) {
      id
      name
      zIndex
      isVisible
      isLocked
      opacity
      userId
      user {
        id
        username
      }
      createdAt
    }
  }
`;

export const UPDATE_LAYER = gql`
  mutation UpdateLayer(
    $id: ID!
    $name: String
    $isVisible: Boolean
    $isLocked: Boolean
    $opacity: Float
    $zIndex: Int
  ) {
    updateLayer(
      id: $id
      name: $name
      isVisible: $isVisible
      isLocked: $isLocked
      opacity: $opacity
      zIndex: $zIndex
    ) {
      id
      name
      zIndex
      isVisible
      isLocked
      opacity
      userId
      user {
        id
        username
      }
      updatedAt
    }
  }
`;

export const DELETE_LAYER = gql`
  mutation DeleteLayer($id: ID!) {
    deleteLayer(id: $id)
  }
`;

export const MERGE_LAYERS = gql`
  mutation MergeLayers($sourceLayerIds: [ID!]!, $targetLayerId: ID!) {
    mergeLayers(sourceLayerIds: $sourceLayerIds, targetLayerId: $targetLayerId) {
      id
      x
      y
      color
      layerId
    }
  }
`;

export const LAYER_UPDATED_SUBSCRIPTION = gql`
  subscription LayerUpdated($canvasId: ID) {
    layerUpdated(canvasId: $canvasId) {
      id
      name
      zIndex
      isVisible
      isLocked
      opacity
      userId
      user {
        id
        username
      }
      updatedAt
    }
  }
`;

export const LAYER_DELETED_SUBSCRIPTION = gql`
  subscription LayerDeleted($canvasId: ID) {
    layerDeleted(canvasId: $canvasId)
  }
`;

export const CHECK_PLAGIARISM = gql`
  query CheckPlagiarism($canvasId: ID!, $layerId: ID, $threshold: Float) {
    checkPlagiarism(canvasId: $canvasId, layerId: $layerId, threshold: $threshold) {
      isWarning
      maxSimilarity
      checkedPixels
      matches {
        artworkId
        artworkName
        similarity
        hashDistance
      }
    }
  }
`;

export const GET_REFERENCE_ARTWORKS = gql`
  query GetReferenceArtworks {
    getReferenceArtworks {
      id
      name
      author
      description
      width
      height
      imageHash
      createdAt
    }
  }
`;

export const GET_ALL_PIXELS = gql`
  query GetAllPixels($canvasId: ID!, $layerIds: [ID!]) {
    getAllPixels(canvasId: $canvasId, layerIds: $layerIds) {
      x
      y
      color
      layerId
      lastModifiedBy {
        id
        username
      }
      lastModifiedAt
    }
  }
`;

export const GET_PIXEL = gql`
  query GetPixel($x: Int!, $y: Int!, $canvasId: ID!, $layerId: ID) {
    getPixel(x: $x, y: $y, canvasId: $canvasId, layerId: $layerId) {
      x
      y
      color
      layerId
      lastModifiedBy {
        id
        username
      }
      lastModifiedAt
    }
  }
`;

export const SET_PIXEL_MUTATION = gql`
  mutation SetPixel($x: Int!, $y: Int!, $color: String!, $canvasId: ID!, $layerId: ID) {
    setPixel(x: $x, y: $y, color: $color, canvasId: $canvasId, layerId: $layerId) {
      id
      x
      y
      color
      layerId
      user {
        id
        username
      }
      createdAt
    }
  }
`;

export const SET_PIXELS_BATCH = gql`
  mutation SetPixelsBatch($pixels: [PixelInput!]!, $canvasId: ID!, $layerId: ID) {
    setPixelsBatch(pixels: $pixels, canvasId: $canvasId, layerId: $layerId) {
      id
      x
      y
      color
      layerId
      user {
        id
        username
      }
      createdAt
    }
  }
`;

export const PIXEL_UPDATED_SUBSCRIPTION = gql`
  subscription PixelUpdated($canvasId: ID, $layerId: ID) {
    pixelUpdated(canvasId: $canvasId, layerId: $layerId) {
      id
      x
      y
      color
      userId
      username
      canvasId
      layerId
      createdAt
    }
  }
`;

export const GET_CANVAS_HISTORY = gql`
  query GetCanvasHistory($canvasId: ID!, $layerId: ID, $limit: Int, $offset: Int) {
    getCanvasHistory(canvasId: $canvasId, layerId: $layerId, limit: $limit, offset: $offset) {
      id
      x
      y
      color
      layerId
      layer {
        id
        name
      }
      user {
        id
        username
        avatar
      }
      createdAt
    }
  }
`;

export const GET_USER_PIXEL_HISTORY = gql`
  query GetUserPixelHistory($userId: ID!, $canvasId: ID, $layerId: ID, $limit: Int, $offset: Int) {
    getUserPixelHistory(userId: $userId, canvasId: $canvasId, layerId: $layerId, limit: $limit, offset: $offset) {
      id
      x
      y
      color
      layerId
      layer {
        id
        name
      }
      user {
        id
        username
      }
      createdAt
    }
  }
`;

export const GET_PIXEL_HISTORY = gql`
  query GetPixelHistory($x: Int!, $y: Int!, $canvasId: ID!, $layerId: ID, $limit: Int, $offset: Int) {
    getPixelHistory(x: $x, y: $y, canvasId: $canvasId, layerId: $layerId, limit: $limit, offset: $offset) {
      id
      color
      layerId
      layer {
        id
        name
      }
      user {
        id
        username
      }
      createdAt
    }
  }
`;

export const GET_ONLINE_USERS = gql`
  query GetOnlineUsers {
    getOnlineUsers {
      id
      username
      avatar
    }
  }
`;

export const USER_JOINED_SUBSCRIPTION = gql`
  subscription UserJoined {
    userJoined {
      id
      username
      avatar
    }
  }
`;

export const EXPORT_NFT_METADATA = gql`
  query ExportNftMetadata(
    $canvasId: ID!
    $authorName: String
    $authorWallet: String
    $description: String
    $layerIds: [ID!]
  ) {
    exportNftMetadata(
      canvasId: $canvasId
      authorName: $authorName
      authorWallet: $authorWallet
      description: $description
      layerIds: $layerIds
    ) {
      name
      description
      image
      pixelCount
      uniqueColors
      createdAt
      author {
        name
        wallet
        bio
      }
      attributes {
        trait_type
        value
      }
    }
  }
`;

export const DOWNLOAD_NFT_JSON = gql`
  mutation DownloadNftJson(
    $canvasId: ID!
    $authorName: String
    $authorWallet: String
    $description: String
    $layerIds: [ID!]
  ) {
    downloadNftJson(
      canvasId: $canvasId
      authorName: $authorName
      authorWallet: $authorWallet
      description: $description
      layerIds: $layerIds
    )
  }
`;

export const UPDATE_USER = gql`
  mutation UpdateUser($avatar: String, $bio: String) {
    updateUser(avatar: $avatar, bio: $bio) {
      id
      username
      avatar
      bio
      updatedAt
    }
  }
`;
