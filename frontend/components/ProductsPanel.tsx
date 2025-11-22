'use client';

import { useState } from 'react';
import { Search, Package, TrendingUp } from 'lucide-react';
import * as contract from '@/lib/contract';

interface ProductsPanelProps {
  setError: (error: string) => void;
  setSuccess: (success: string) => void;
}

export default function ProductsPanel({ setError, setSuccess }: ProductsPanelProps) {
  const [productId, setProductId] = useState('');
  const [product, setProduct] = useState<contract.Product | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) return;

    try {
      setLoading(true);
      setError('');
      const productData = await contract.getProduct(parseInt(productId));
      setProduct(productData);
      setSuccess('Product loaded successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(contract.parseContractError(err));
      setProduct(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Product Tracking</h2>
        <p className="text-gray-600">Search and track products through the supply chain</p>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearch} className="flex gap-3">
        <div className="flex-1">
          <input
            type="number"
            placeholder="Enter Product ID"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          <Search className="w-5 h-5" />
          <span>{loading ? 'Searching...' : 'Search'}</span>
        </button>
      </form>

      {/* Product Details */}
      {product && (
        <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
          <div className="flex items-start justify-between mb-6">
            <div className="flex items-center space-x-3">
              <Package className="w-8 h-8 text-blue-600" />
              <div>
                <h3 className="text-xl font-bold text-gray-900">{product.name}</h3>
                <p className="text-gray-600 text-sm">Product #{productId}</p>
              </div>
            </div>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${contract.getStatusColor(product.status)}`}>
              {contract.getStatusName(product.status)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <InfoItem label="Description" value={product.description} />
            <InfoItem
              label="Current Owner"
              value={`${product.currentOwner.substring(0, 10)}...${product.currentOwner.substring(38)}`}
            />
            {product.price !== undefined && (
              <InfoItem
                label="Product Price"
                value={`${contract.formatEther(product.price)} ETH`}
              />
            )}
            {product.manufacturer && (
              <InfoItem
                label="Manufacturer"
                value={`${product.manufacturer.substring(0, 10)}...${product.manufacturer.substring(38)}`}
              />
            )}
          </div>

          {/* Supply Chain Timeline */}
          <div className="mt-8">
            <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-blue-600" />
              Supply Chain Progress
            </h4>
            <SupplyChainTimeline status={product.status} />
          </div>
        </div>
      )}

      {!product && !loading && (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">Enter a Product ID to view details</p>
        </div>
      )}
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-gray-500 mb-1">{label}</p>
      <p className="text-gray-900 font-medium">{value}</p>
    </div>
  );
}

function SupplyChainTimeline({ status }: { status: contract.Status }) {
  const stages = [
    { name: 'Manufactured', status: contract.Status.Manufactured },
    { name: 'In Transit', status: contract.Status.InTransit },
    { name: 'Delivered', status: contract.Status.Delivered },
    { name: 'Sold', status: contract.Status.Sold },
  ];

  return (
    <div className="relative">
      <div className="absolute top-5 left-0 right-0 h-0.5 bg-gray-200" />
      <div
        className="absolute top-5 left-0 h-0.5 bg-blue-600 transition-all duration-500"
        style={{ width: `${(status / 3) * 100}%` }}
      />
      <div className="relative flex justify-between">
        {stages.map((stage, index) => (
          <div key={stage.name} className="flex flex-col items-center">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 transition-all ${
                status >= stage.status 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-200 text-gray-500'
              }`}
            >
              {status >= stage.status ? '✓' : index + 1}
            </div>
            <p className={`text-sm font-medium ${
              status >= stage.status ? 'text-blue-600' : 'text-gray-500'
            }`}>
              {stage.name}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

